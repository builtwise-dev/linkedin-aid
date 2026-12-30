import { formatConnectionStatus } from '@/helpers/person-details-helper';
import type { ConnectionRequest } from '@/types/connection-request/connection-request';
import type { ConnectionRequestCrmUpdate } from '@/types/connection-request/crm-update';
import type { OptionalDeepReadonly } from '@/types/common';

/** What the CRM knows about a person that decides whether their status may change. */
export interface CrmPersonConnection {
  linkedinMemberId?: string | null;
  connectionStatus: string;
  manualProperties?: readonly string[] | null;
}

/** Stored as the reason of updates that the member dismissed in the CRM. */
export const DISMISSED_REASON = 'dismissed by you';

type CrmUpdateOutcome = Pick<ConnectionRequestCrmUpdate, 'state' | 'reason'>;

/** Why an update needs no save, or nothing when it has to be saved. */
export function getCrmUpdateOutcome(
  person: CrmPersonConnection | undefined,
  update: Pick<ConnectionRequestCrmUpdate, 'status' | 'replacesSentUpdate'>,
): CrmUpdateOutcome | undefined {
  // Checked first, as saving someone unknown would add them.
  if (!person) return { state: 'skipped', reason: 'not in the CRM' };

  const { connectionStatus, manualProperties } = person;
  if (connectionStatus === update.status) return { state: 'saved' };
  if (connectionStatus === 'connected') return { state: 'skipped', reason: 'already connected' };
  if (manualProperties?.includes('connectionStatus')) {
    return { state: 'skipped', reason: 'the status was set by hand' };
  }

  const isAfterSent = connectionStatus === 'connection_requested' || update.replacesSentUpdate;
  if (update.status === 'connected' && !isAfterSent) {
    const sent = formatConnectionStatus('connection_requested');
    return { state: 'skipped', reason: `the status was not "${sent}"` };
  }

  return undefined;
}

/** The CRM status that a request stands for now. */
export const getRequestedCrmStatus = ({
  status,
}: Pick<ConnectionRequest, 'status'>): ConnectionRequestCrmUpdate['status'] =>
  status === 'accepted' ? 'connected' : 'connection_requested';

/** The update a member asks for: it is sent whatever the switches say. */
export const createApprovedCrmUpdate = (
  request: Pick<ConnectionRequest, 'status'>,
  workspaceId: string,
): ConnectionRequestCrmUpdate => ({
  status: getRequestedCrmStatus(request),
  state: 'waiting',
  workspaceId,
  isApproved: true,
  // "Request sent" may have never reached the CRM; the member sees both statuses.
  replacesSentUpdate: request.status === 'accepted',
});

export interface CrmUpdateSuggestion<TPerson extends CrmPersonConnection> {
  request: OptionalDeepReadonly<ConnectionRequest>;
  person: TPerson;
  from: string;
  to: ConnectionRequestCrmUpdate['status'];
  /** Queued, and not tried yet. */
  isUpdating: boolean;
  isDismissed: boolean;
  /** Why the last try failed. */
  reason?: string;
}

/** The captured requests that would change the status of someone in the workspace, newest first. */
export function getCrmUpdateSuggestions<TPerson extends CrmPersonConnection>(
  requests: OptionalDeepReadonly<ConnectionRequest[]>,
  people: readonly TPerson[],
  workspaceId: string,
): CrmUpdateSuggestion<TPerson>[] {
  const peopleByMemberId = new Map(
    people.flatMap((person) =>
      person.linkedinMemberId ? [[person.linkedinMemberId, person] as const] : [],
    ),
  );
  const seenMemberIds = new Set<string>();

  return [...requests]
    .sort((a, b) => b.sentAt - a.sentAt)
    .flatMap((request) => {
      const { crm, memberId } = request;
      const person = memberId ? peopleByMemberId.get(memberId) : undefined;

      // Only the last request to a person tells how things stand.
      if (!memberId || !person || seenMemberIds.has(memberId)) return [];
      seenMemberIds.add(memberId);

      if (crm?.workspaceId && crm.workspaceId !== workspaceId) return [];

      const update = createApprovedCrmUpdate(request, workspaceId);
      const isHandled = crm?.status === update.status && crm.state !== 'waiting';
      const isDismissed = isHandled && crm.reason === DISMISSED_REASON;
      if ((isHandled && !isDismissed) || getCrmUpdateOutcome(person, update)) return [];

      const isWaiting = crm?.state === 'waiting';
      return [
        {
          request,
          person,
          from: person.connectionStatus,
          to: update.status,
          isUpdating: isWaiting && !crm.reason,
          isDismissed,
          reason: isWaiting ? crm.reason : undefined,
        },
      ];
    });
}
