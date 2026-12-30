import { CombinedGraphQLErrors, gql, type DocumentNode } from '@apollo/client';
import personStatusSource from '@/graphql/operations/crm-person-status.graphql?raw';
import savePersonSource from '@/graphql/operations/save-crm-person.graphql?raw';
import {
  CONNECTION_REQUEST_CRM_SETTINGS_KEY,
  DEFAULT_CONNECTION_REQUEST_CRM_SETTINGS,
} from '@/constants/connection-request';
import { CRM_ACTIVE_WORKSPACE_KEY } from '@/constants/workspace';
import { db } from '@/db/schema';
import { apolloClient } from '@/graphql/client';
import { formatConnectionStatus } from '@/helpers/person-details-helper';
import { storageService } from '@/services/storage-service';
import { auth } from '@/utils/firebase';
import type { ConnectionRequest } from '@/types/connection-request/connection-request';
import type {
  ConnectionRequestCrmSettings,
  ConnectionRequestCrmUpdate,
} from '@/types/connection-request/crm-update';

interface CrmPersonStatus {
  connectionStatus: string;
  manualProperties: string[];
}

const personStatusQuery = gql(personStatusSource) as DocumentNode;
const savePersonMutation = gql(savePersonSource) as DocumentNode;

const isEnabled = (
  settings: ConnectionRequestCrmSettings,
  status: ConnectionRequestCrmUpdate['status'],
) => (status === 'connected' ? settings.onAccepted : settings.onSent);

/** Brings the status of sent requests to people who are already in the CRM. Never adds people. */
export class ConnectionRequestCrmService {
  private currentSync?: Promise<void>;
  private isSyncNeeded = false;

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
      const settings = await this.getSettings();

      for (const request of requests) {
        const update = request.crm!;
        // Nothing is sent after the switch was turned off.
        const result = isEnabled(settings, update.status)
          ? await this.send(request, update)
          : undefined;

        await db.connectionRequests
          .where('id')
          .equals(request.id)
          .modify((stored) => {
            // The person accepted meanwhile, which is a new update.
            if (stored.crm?.status !== update.status) return;

            if (result) stored.crm = result;
            else delete stored.crm;
          });
      }
    }
  }

  private async send(
    { memberId }: ConnectionRequest,
    update: ConnectionRequestCrmUpdate,
  ): Promise<ConnectionRequestCrmUpdate> {
    const workspaceId = update.workspaceId ?? (await this.getWorkspaceId());
    const finish = (
      state: ConnectionRequestCrmUpdate['state'],
      reason?: string,
    ): ConnectionRequestCrmUpdate => ({ ...update, workspaceId, state, reason });

    if (!memberId) return finish('skipped', 'LinkedIn did not identify this person');
    if (!auth.currentUser) return finish('waiting', 'sign in to the CRM');
    if (!workspaceId) return finish('waiting', 'choose a workspace in CRM Data Sync');

    const context = { headers: { 'x-workspace-id': workspaceId } };

    try {
      const { data } = await apolloClient.query<{ person: CrmPersonStatus | null }>({
        query: personStatusQuery,
        variables: { linkedinMemberId: memberId, salesNavigatorId: null },
        fetchPolicy: 'no-cache',
        context,
      });

      const person = data?.person;
      // Checked first, as saving someone unknown would add them.
      if (!person) return finish('skipped', 'not in the CRM');

      const { connectionStatus, manualProperties } = person;
      if (connectionStatus === update.status) return finish('saved');
      if (connectionStatus === 'connected') return finish('skipped', 'already connected');
      if (manualProperties.includes('connectionStatus')) {
        return finish('skipped', 'the status was set by hand');
      }

      const isAfterSent = connectionStatus === 'connection_requested' || update.replacesSentUpdate;
      if (update.status === 'connected' && !isAfterSent) {
        return finish(
          'skipped',
          `the status was not "${formatConnectionStatus('connection_requested')}"`,
        );
      }

      await apolloClient.mutate({
        mutation: savePersonMutation,
        variables: { input: { linkedinMemberId: memberId, connectionStatus: update.status } },
        fetchPolicy: 'no-cache',
        context,
      });
      return finish('saved');
    } catch (error) {
      console.error('Failed to update the CRM from a connection request.', error);
      return finish(
        'waiting',
        CombinedGraphQLErrors.is(error) ? error.message : 'the CRM could not be reached',
      );
    }
  }
}

export const connectionRequestCrmService = new ConnectionRequestCrmService();
