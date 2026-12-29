import { db } from '@/db/schema';
import { MessageType } from '@/constants/message-types';
import { createConnectionRequest } from '@/helpers/connection-request-helper';
import { memberIdFromUrn } from '@/helpers/crm-person-helper';
import type { Lead } from '@/types/linkedin/lead/lead';

export class ConnectionRequestService {
  async handleMessage(msg: any) {
    if (msg.type !== MessageType.CONNECTION_REQUEST_SENT) return;

    const request = createConnectionRequest(msg.data, Date.now());
    if (request) await db.connectionRequests.put(request);
  }

  /** Accepts the pending requests to people that LinkedIn now shows as 1st-degree connections. */
  async acceptFromLeads(leads: Partial<Lead>[]) {
    const memberIds = leads.flatMap(({ main, searchResult }) => {
      const profile = main ?? searchResult;
      const memberId = profile?.degree === 1 && memberIdFromUrn(profile.objectUrn);
      return memberId ? [memberId] : [];
    });
    if (memberIds.length === 0) return;

    await db.transaction('rw', db.connectionRequests, async () => {
      const requests = await db.connectionRequests
        .where('memberId')
        .anyOf(memberIds)
        .sortBy('sentAt');

      // Only the last request to a person can be the accepted one.
      const latest = new Map(requests.map((request) => [request.memberId, request]));
      const accepted = [...latest.values()].filter(({ status }) => status === 'pending');

      await db.connectionRequests.bulkPut(
        accepted.map((request) => ({ ...request, status: 'accepted', acceptedAt: Date.now() })),
      );
    });
  }
}

export const connectionRequestService = new ConnectionRequestService();
