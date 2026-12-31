import merge from 'deepmerge';
import { db } from '@/db/schema';
import { MessageType } from '@/constants/message-types';
import { BASE_URL } from '@/constants/urls';
import {
  getSalesNavigatorLeadUrl,
  isSalesNavigatorLeadUrl,
  normalizeSalesNavigatorLeadUrl,
} from '@/helpers/url-helpers';
import { crmPageUpdateService } from '@/services/crm-page-update-service';
import { connectionRequestService } from '@/services/connection-request-service';
import type { Lead } from '@/types/linkedin/lead/lead';
import type { SalesApiInsightsV2 } from '@/types/linkedin/lead/salesApiInsightsV2';

export class LeadService {
  private lastTabUrls: Record<number, string> = {};

  setTabUrl(tabId: number, url: string) {
    this.lastTabUrls[tabId] = url;
  }

  /** `tabId` is the page the leads were captured on. */
  async updateLeadsInStorage(
    updates: Record<string, { update: Partial<Lead>; deepMerge?: boolean }>,
    tabId?: number,
  ) {
    const urns = Object.keys(updates);
    const existingLeads = await db.leads.bulkGet(urns);
    const leadsToPut: Lead[] = [];

    for (let i = 0; i < urns.length; i++) {
      const urn = urns[i];
      const { update, deepMerge } = updates[urn];
      const existingLead = existingLeads[i] || { entityUrn: urn, updatedAt: Date.now() };

      let updatedLead: Lead;
      if (deepMerge) {
        updatedLead = merge(existingLead, update, {
          arrayMerge: (destinationArray, sourceArray) => sourceArray,
        });
      } else {
        updatedLead = {
          ...existingLead,
          ...update,
        };
      }

      // The profile's value is shown first, so a newer search result has to update it: the request
      // may have been sent, accepted or withdrawn since the profile was captured.
      const isInvited = update.searchResult?.pendingInvitation;
      if (updatedLead.main && !update.main && isInvited !== undefined) {
        updatedLead.main = { ...updatedLead.main, pendingInvitation: isInvited };
      }

      updatedLead.updatedAt = Date.now();
      leadsToPut.push(updatedLead);
    }

    await db.leads.bulkPut(leadsToPut);
    await connectionRequestService.acceptFromLeads(
      Object.values(updates).map(({ update }) => update),
      tabId,
    );
  }

  async updateLeadInStorage(
    urn: string,
    update: Partial<Lead>,
    deepMerge = false,
    tabId?: number,
  ) {
    await this.updateLeadsInStorage({ [urn]: { update, deepMerge } }, tabId);
  }

  async updateLeadInsightsInStorage(urn: string, data: SalesApiInsightsV2) {
    const isPagination = data.paging?.start > 0;

    if (isPagination) {
      const existingLead = await db.leads.get(urn);

      if (existingLead?.insights) {
        const mergedElements = [...(existingLead.insights.elements || []), ...(data.elements || [])];
        const uniqueElements = Array.from(new Map(mergedElements.map((item) => [item.insightId, item])).values());

        await this.updateLeadInStorage(urn, {
          insights: {
            ...data,
            elements: uniqueElements,
          },
        });
      } else {
        await this.updateLeadInStorage(urn, { insights: data });
      }
    } else {
      await this.updateLeadInStorage(urn, { insights: data });
    }
  }

  async handleMessage(msg: any, sender: any) {
    const tabId: number | undefined = sender.tab?.id;
    const tabUrl = tabId ? this.lastTabUrls[tabId] : undefined;

    const getProfileUrl = (urn: string) => {
      if (tabUrl && isSalesNavigatorLeadUrl(tabUrl)) {
        return normalizeSalesNavigatorLeadUrl(tabUrl);
      }
      const url = getSalesNavigatorLeadUrl(urn);
      return url ? normalizeSalesNavigatorLeadUrl(url) : undefined;
    };

    if (msg.type === MessageType.LEAD_CAPTURED) {
      const urn = msg.data.entityUrn;
      if (urn) {
        const update = { main: msg.data, profileUrl: getProfileUrl(urn) };
        await this.updateLeadInStorage(urn, update, false, tabId);
        crmPageUpdateService.handleCapture(tabId);
      }
    }

    if (msg.type === MessageType.LEAD_EXTRA_CAPTURED) {
      const urn = msg.data.entityUrn;
      if (urn) {
        const update = { extra: msg.data, profileUrl: getProfileUrl(urn) };
        await this.updateLeadInStorage(urn, update, false, tabId);
        crmPageUpdateService.handleCapture(tabId);
      }
    }

    if (msg.type === MessageType.LEAD_INSIGHTS_CAPTURED) {
      const urn = new URL(msg.url, BASE_URL).searchParams.get('profile');
      if (urn) {
        const data = msg.data as SalesApiInsightsV2;
        this.updateLeadInsightsInStorage(urn, data);
      }
    }
  }
}

export const leadService = new LeadService();
