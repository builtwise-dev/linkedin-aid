import { db } from '@/db/schema';
import { MessageType } from '@/constants/message-types';
import { createConnectionRequest } from '@/helpers/connection-request-helper';
import { getLeadPersonIds, memberIdFromUrn } from '@/helpers/crm-person-helper';
import { connectionRequestCrmService } from '@/services/connection-request-crm-service';
import { getCrmUpdateSettings, showPageNotice } from '@/services/page-notice-service';
import { formatConnectionStatus } from '@/helpers/person-details-helper';
import type { ConnectionRequest } from '@/types/connection-request/connection-request';
import type { Lead } from '@/types/linkedin/lead/lead';

/** Tells on the page what became of the updates it caused. */
async function notifyPage(tabId: number, requestIds: string[]) {
  if (!(await getCrmUpdateSettings()).notifyConnection) return;

  const stored = await db.connectionRequests.bulkGet(requestIds);
  const requests = stored.filter((request): request is ConnectionRequest => !!request?.crm);
  const saved = requests.filter(({ crm }) => crm?.state === 'saved');
  const waiting = requests.filter(({ crm }) => crm?.state === 'waiting' && crm.reason);

  // People who are not in the CRM, or need no change, are not worth a message.
  const shown = saved.length ? saved : waiting;
  const [first] = shown;
  if (!first?.crm) return;

  const who = shown.length === 1 ? (first.name ?? 'This person') : `${shown.length} people`;
  const verb = shown.length === 1 ? 'was' : 'were';
  const status = formatConnectionStatus(first.crm.status);

  await showPageNotice(
    tabId,
    saved.length
      ? {
          slot: 'connection',
          state: 'updated',
          title: `${who} ${verb} updated in the CRM`,
          changes: [{ label: 'Connection status', from: '', to: status }],
        }
      : {
          slot: 'connection',
          state: 'failed',
          title: `${who} ${verb} not updated in the CRM yet`,
          text: `“${status}” waits and is sent later: ${first.crm.reason}.`,
        },
  );
}

const syncWithCrm = async (tabId?: number, requestIds: string[] = []) => {
  try {
    await connectionRequestCrmService.sync();
    if (tabId !== undefined && requestIds.length) await notifyPage(tabId, requestIds);
  } catch (error) {
    console.error('Failed to sync connection requests with the CRM.', error);
  }
};

export class ConnectionRequestService {
  async handleMessage(msg: any, sender?: any) {
    if (msg.type === MessageType.SYNC_CONNECTION_REQUESTS) void syncWithCrm();
    if (msg.type !== MessageType.CONNECTION_REQUEST_SENT) return;

    const request = createConnectionRequest(msg.data, Date.now());
    if (!request) return;

    const crm = await connectionRequestCrmService.createUpdate('connection_requested');
    await db.connectionRequests.put(crm ? { ...request, crm } : request);
    if (request.memberId) await this.markLeadsAsInvited(request.memberId);
    if (crm) void syncWithCrm(sender?.tab?.id, [request.id]);
  }

  /**
   * Sets on the captured leads what LinkedIn will say about the person from now on, so they show
   * the request before they are captured again. The next capture replaces it with LinkedIn's value.
   */
  private async markLeadsAsInvited(memberId: string) {
    await db.leads
      .filter((lead) => getLeadPersonIds(lead).linkedinMemberId === memberId)
      .modify((lead) => {
        // `updatedAt` stays, as nothing was captured again.
        if (lead.main) lead.main.pendingInvitation = true;
        if (lead.searchResult) lead.searchResult.pendingInvitation = true;
      });
  }

  /** Accepts the pending requests to people that LinkedIn now shows as 1st-degree connections. */
  async acceptFromLeads(leads: Partial<Lead>[], tabId?: number) {
    const memberIds = leads.flatMap(({ main, searchResult }) => {
      const profile = main ?? searchResult;
      const memberId = profile?.degree === 1 && memberIdFromUrn(profile.objectUrn);
      return memberId ? [memberId] : [];
    });
    if (memberIds.length === 0) return;

    // Read before the transaction, which only stays open for database calls.
    const crm = await connectionRequestCrmService.createUpdate('connected');

    const acceptedIds = await db.transaction('rw', db.connectionRequests, async () => {
      const requests = await db.connectionRequests
        .where('memberId')
        .anyOf(memberIds)
        .sortBy('sentAt');

      // Only the last request to a person can be the accepted one.
      const latest = new Map(requests.map((request) => [request.memberId, request]));
      const accepted = [...latest.values()].filter(({ status }) => status === 'pending');

      await db.connectionRequests.bulkPut(
        accepted.map((request) => ({
          ...request,
          status: 'accepted',
          acceptedAt: Date.now(),
          ...(crm && {
            crm: {
              ...crm,
              // Both changes of a request go to the same workspace.
              workspaceId: request.crm?.workspaceId ?? crm.workspaceId,
              replacesSentUpdate: request.crm?.state === 'waiting',
            },
          }),
        })),
      );

      return accepted.map(({ id }) => id);
    });

    if (crm && acceptedIds.length > 0) void syncWithCrm(tabId, acceptedIds);
  }
}

export const connectionRequestService = new ConnectionRequestService();
