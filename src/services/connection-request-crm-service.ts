import { CombinedGraphQLErrors, gql, type DocumentNode } from '@apollo/client';
import personStatusSource from '@/graphql/operations/crm-person-status.graphql?raw';
import peopleConnectionsSource from '@/graphql/operations/crm-people-connections.graphql?raw';
import savePersonSource from '@/graphql/operations/save-crm-person.graphql?raw';
import {
  CONNECTION_REQUEST_CRM_SETTINGS_KEY,
  DEFAULT_CONNECTION_REQUEST_CRM_SETTINGS,
} from '@/constants/connection-request';
import { CRM_ACTIVE_WORKSPACE_KEY } from '@/constants/workspace';
import { db } from '@/db/schema';
import { apolloClient } from '@/graphql/client';
import { workspaceContext } from '@/graphql/workspace-context';
import {
  getCrmUpdateOutcome,
  type CrmPersonConnection,
} from '@/helpers/connection-request-crm-helper';
import { storageService } from '@/services/storage-service';
import { auth } from '@/utils/firebase';
import type { ConnectionRequest } from '@/types/connection-request/connection-request';
import type {
  ConnectionRequestCrmSettings,
  ConnectionRequestCrmUpdate,
} from '@/types/connection-request/crm-update';

interface SyncFailure {
  reason: string;
  /** The CRM is out of reach, so trying the rest would fail as well. */
  stopsAll: boolean;
}

/** People looked up together. Small, so what is known of them is still right when it is saved. */
const BATCH_SIZE = 25;

/** Between two saves; the API allows 20 in 10 seconds. */
const SAVE_INTERVAL = 600;

const personStatusQuery = gql(personStatusSource) as DocumentNode;
const peopleConnectionsQuery = gql(peopleConnectionsSource) as DocumentNode;
const savePersonMutation = gql(savePersonSource) as DocumentNode;

const isEnabled = (
  settings: ConnectionRequestCrmSettings,
  status: ConnectionRequestCrmUpdate['status'],
) => (status === 'connected' ? settings.onAccepted : settings.onSent);

function getFailure(error: unknown): SyncFailure {
  console.error('Failed to update the CRM from a connection request.', error);

  if (/too many requests|throttler/i.test(String(error))) {
    return { reason: 'the CRM is busy', stopsAll: true };
  }
  return CombinedGraphQLErrors.is(error)
    ? { reason: error.message, stopsAll: false }
    : { reason: 'the CRM could not be reached', stopsAll: true };
}

/** Brings the status of sent requests to people who are already in the CRM. Never adds people. */
export class ConnectionRequestCrmService {
  private currentSync?: Promise<void>;
  private isSyncNeeded = false;
  private lastSaveAt = 0;

  private async getSettings(): Promise<ConnectionRequestCrmSettings> {
    const local = await storageService.getLocal(CONNECTION_REQUEST_CRM_SETTINGS_KEY);
    return {
      ...DEFAULT_CONNECTION_REQUEST_CRM_SETTINGS,
      ...local[CONNECTION_REQUEST_CRM_SETTINGS_KEY],
    };
  }

  private async getWorkspaceId(): Promise<string | undefined> {
    const local = await storageService.getLocal(CRM_ACTIVE_WORKSPACE_KEY);
    return local[CRM_ACTIVE_WORKSPACE_KEY];
  }

  /** The update to store with a request, or nothing when its switch is off. */
  async createUpdate(
    status: ConnectionRequestCrmUpdate['status'],
  ): Promise<ConnectionRequestCrmUpdate | undefined> {
    if (!isEnabled(await this.getSettings(), status)) return undefined;
    return { status, state: 'waiting', workspaceId: await this.getWorkspaceId() };
  }

  /** Sends the waiting updates. A call during a running sync starts one more after it. */
  sync(): Promise<void> {
    this.isSyncNeeded = true;
    this.currentSync ??= this.run().finally(() => {
      this.currentSync = undefined;
    });
    return this.currentSync;
  }

  private async run() {
    while (this.isSyncNeeded) {
      this.isSyncNeeded = false;

      const requests = await db.connectionRequests
        .filter(({ crm }) => crm?.state === 'waiting')
        .sortBy('sentAt');
      if (requests.length === 0) return;

      await auth.authStateReady();
      await this.syncRequests(requests);
    }
  }

  private async syncRequests(requests: ConnectionRequest[]) {
    if (!auth.currentUser) return this.keepWaiting(requests, 'sign in to the CRM');

    const activeWorkspaceId = await this.getWorkspaceId();
    const byWorkspace = Map.groupBy(
      requests,
      ({ crm }) => crm?.workspaceId ?? activeWorkspaceId ?? '',
    );

    for (const [workspaceId, group] of byWorkspace) {
      if (!workspaceId) {
        await this.keepWaiting(group, 'choose a workspace in CRM Data Sync');
        continue;
      }

      for (let start = 0; start < group.length; start += BATCH_SIZE) {
        const failure = await this.syncBatch(group.slice(start, start + BATCH_SIZE), workspaceId);
        if (!failure) continue;

        // Without a connection the other workspaces would fail too.
        if (failure.stopsAll) return this.keepWaiting(requests, failure.reason);

        await this.keepWaiting(group, failure.reason);
        break;
      }
    }
  }

  /** Looks the people up together, then saves the changes one by one. */
  private async syncBatch(
    requests: ConnectionRequest[],
    workspaceId: string,
  ): Promise<SyncFailure | undefined> {
    let people: Map<string, CrmPersonConnection>;
    try {
      people = await this.getPeople(requests, workspaceId);
    } catch (error) {
      return getFailure(error);
    }

    for (const request of requests) {
      // Read again, as it may have been dismissed, removed or accepted, or its switch turned off.
      const update = await this.getWaitingUpdate(request);
      if (!update) continue;

      if (!request.memberId) {
        const reason = 'LinkedIn did not identify this person';
        await this.finish(request, { ...update, workspaceId, state: 'skipped', reason });
        continue;
      }

      const outcome = getCrmUpdateOutcome(people.get(request.memberId), update);
      if (outcome) {
        await this.finish(request, { ...update, workspaceId, reason: undefined, ...outcome });
        continue;
      }

      try {
        await this.save(request.memberId, update.status, workspaceId);
        await this.finish(request, {
          ...update,
          workspaceId,
          state: 'saved',
          reason: undefined,
        });
      } catch (error) {
        const failure = getFailure(error);
        if (failure.stopsAll) return failure;
        await this.keepWaiting([request], failure.reason);
      }
    }

    return undefined;
  }

  private async getWaitingUpdate({ id, crm }: ConnectionRequest) {
    const stored = await db.connectionRequests.get(id);
    const update = stored?.crm;
    if (update?.state !== 'waiting' || update.status !== crm?.status) return undefined;

    if (!update.isApproved && !isEnabled(await this.getSettings(), update.status)) {
      await this.finish({ id, crm }, undefined);
      return undefined;
    }

    return update;
  }

  private async getPeople(requests: ConnectionRequest[], workspaceId: string) {
    const context = workspaceContext(workspaceId);
    const memberIds = requests.flatMap(({ memberId }) => memberId ?? []);
    let people: (CrmPersonConnection | null | undefined)[] = [];

    if (memberIds.length === 1) {
      const { data } = await apolloClient.query<{ person: CrmPersonConnection | null }>({
        query: personStatusQuery,
        variables: { linkedinMemberId: memberIds[0], salesNavigatorId: null },
        fetchPolicy: 'no-cache',
        context,
      });
      people = [data?.person];
    } else if (memberIds.length > 1) {
      // The API counts every lookup against its rate limit, so many people are read in one.
      const { data } = await apolloClient.query<{ people: CrmPersonConnection[] }>({
        query: peopleConnectionsQuery,
        fetchPolicy: 'no-cache',
        context,
      });
      people = data?.people ?? [];
    }

    return new Map(
      people.flatMap((person) =>
        person?.linkedinMemberId ? [[person.linkedinMemberId, person] as const] : [],
      ),
    );
  }

  private async save(
    linkedinMemberId: string,
    connectionStatus: ConnectionRequestCrmUpdate['status'],
    workspaceId: string,
  ) {
    const pause = this.lastSaveAt + SAVE_INTERVAL - Date.now();
    if (pause > 0) await new Promise((resolve) => setTimeout(resolve, pause));
    this.lastSaveAt = Date.now();

    await apolloClient.mutate({
      mutation: savePersonMutation,
      variables: { input: { linkedinMemberId, connectionStatus } },
      fetchPolicy: 'no-cache',
      context: workspaceContext(workspaceId),
    });
  }

  /** Stores the result, unless the update was replaced or dismissed meanwhile. */
  private async finish(
    { id, crm }: Pick<ConnectionRequest, 'id' | 'crm'>,
    result: ConnectionRequestCrmUpdate | undefined,
  ) {
    await db.connectionRequests
      .where('id')
      .equals(id)
      .modify((stored) => {
        if (stored.crm?.state !== 'waiting' || stored.crm.status !== crm?.status) return;

        if (result) stored.crm = result;
        else delete stored.crm;
      });
  }

  /** Notes why the updates that are still waiting could not be sent. */
  private async keepWaiting(requests: ConnectionRequest[], reason: string) {
    await db.connectionRequests
      .where('id')
      .anyOf(requests.map(({ id }) => id))
      .modify((stored) => {
        if (stored.crm?.state === 'waiting') stored.crm.reason = reason;
      });
  }
}

export const connectionRequestCrmService = new ConnectionRequestCrmService();
