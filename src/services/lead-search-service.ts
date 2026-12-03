import { storageService } from '@/services/storage-service';
import { MessageType } from '@/constants/message-types';
import { BASE_URL } from '@/constants/urls';
import { db } from '@/db/schema';
import { companyService } from '@/services/company-service';
import { leadService } from '@/services/lead-service';
import { getSearchSessionKeyFromTabUrl, getSearchSessionKey } from '@/helpers/search-url-helpers';
import {
  getSalesNavigatorLeadUrl,
  getSalesNavigatorCompanyUrl,
  isSalesNavigatorLeadUrl,
  isSalesNavigatorCompanyUrl,
  normalizeSalesNavigatorLeadUrl,
} from '@/helpers/url-helpers';
import { SearchSessionSource, SearchApiQueryType } from '@/types/linkedin/search/search';
import type { SalesApiLeadSearchResponse } from '@/types/linkedin/search/salesApiLeadSearch';
import type { PersonasStorage } from '@/types/linkedin/search/search';
import type { SalesApiPersonasResponse } from '@/types/linkedin/search/salesApiPersonas';

export class LeadSearchService {
  private lastTabUrls: Record<number, string> = {};

  setTabUrl(tabId: number, url: string) {
    this.lastTabUrls[tabId] = url;
  }

  async handleMessage(msg: any, sender: any) {
    const tabUrl = sender.tab?.id ? this.lastTabUrls[sender.tab.id] : undefined;

    const getProfileUrl = (urn: string) => {
      if (tabUrl && isSalesNavigatorLeadUrl(tabUrl)) {
        return normalizeSalesNavigatorLeadUrl(tabUrl);
      }
      const url = getSalesNavigatorLeadUrl(urn);
      return url ? normalizeSalesNavigatorLeadUrl(url) : undefined;
    };

    if (msg.type === MessageType.LEAD_SEARCH_CAPTURED) {
      const data = msg.data as SalesApiLeadSearchResponse;
      const requestUrl = new URL(msg.url, BASE_URL);
      const apiQuery = requestUrl.searchParams.get('query');
      const sessionId = requestUrl.searchParams.get('sessionId');

      const q = requestUrl.searchParams.get('q');

      let source = SearchSessionSource.SEARCH;
      if (q === SearchApiQueryType.RELATIONSHIP_EXPLORER || q === SearchApiQueryType.ORGANIZATION) {
        source = SearchSessionSource.COMPANY;
      } else if (q === SearchApiQueryType.SEARCH_QUERY) {
        source = SearchSessionSource.SEARCH;
      } else {
        // Fallback to previous logic if q doesn't match known patterns
        source = tabUrl && isSalesNavigatorCompanyUrl(tabUrl) ? SearchSessionSource.COMPANY : SearchSessionSource.SEARCH;
      }

      const searchSessionKeyPrefix = source;
      const searchSessionKey = `${searchSessionKeyPrefix}:${(apiQuery ? getSearchSessionKey(apiQuery, sessionId) : null)
        || (tabUrl ? getSearchSessionKeyFromTabUrl(tabUrl) : null)
        || apiQuery}`;

      let companyUrn: string | undefined;
      let personaId: string | undefined;

      if (searchSessionKey && apiQuery) {
        const companyMatch = apiQuery.match(/type:CURRENT_COMPANY,values:List\(\(id:(\d+)/);
        const organizationId = requestUrl.searchParams.get('organizationId');
        if (companyMatch || organizationId) {
          companyUrn = `urn:li:fs_salesCompany:${companyMatch ? companyMatch[1] : organizationId}`;
        }

        const personaMatch = apiQuery.match(/type:PERSONA,values:List\(\(id:(\d+)/);
        if (personaMatch) {
          personaId = personaMatch[1];
        }

        const searchSession = (await db.searchSessions.get(searchSessionKey)) || {
          id: searchSessionKey,
          query: apiQuery,
          tabUrl,
          total: data.paging.total,
          pageSize: data.paging.count,
          leadUrnsByPage: {},
          updatedAt: Date.now(),
          searchTitle: data.metadata.searchTitle,
          companyUrn,
          personaId,
          source,
        };

        const page = Math.floor(data.paging.start / data.paging.count);
        const leadUrns = data.elements.map(e => e.entityUrn).filter((urn): urn is string => !!urn);

        searchSession.leadUrnsByPage[page] = leadUrns;
        if (tabUrl) {
          searchSession.tabUrl = tabUrl;
          if (!searchSession.source || searchSession.source === SearchSessionSource.SEARCH || searchSession.source === SearchSessionSource.COMPANY) {
            searchSession.source = source;
          }
        }
        searchSession.updatedAt = Date.now();
        searchSession.total = data.paging.total;
        searchSession.pageSize = data.paging.count;
        searchSession.searchTitle = data.metadata.searchTitle;
        searchSession.heroCard = data.metadata.heroCard;
        searchSession.companyUrn = companyUrn || searchSession.companyUrn;
        searchSession.personaId = personaId || searchSession.personaId;

        const companyUpdates: Record<string, { update: any, deepMerge: boolean }> = {};
        if (data.metadata.heroCard?.entityType === 'COMPANY') {
          const companyData = data.metadata.heroCard.entity['com.linkedin.sales.company.Company'];
          if (companyData?.entityUrn) {
            companyUpdates[companyData.entityUrn] = {
              update: {
                main: companyData as any,
                profileUrl: getSalesNavigatorCompanyUrl(companyData.entityUrn) || undefined,
              },
              deepMerge: true,
            };
          }
        }

        await db.searchSessions.put(searchSession);

        if (Object.keys(companyUpdates).length > 0) {
          await companyService.updateCompaniesInStorage(companyUpdates);
        }
      }

      if (data.elements) {
        const leadUpdates: Record<string, { update: any, deepMerge: boolean }> = {};
        for (const element of data.elements) {
          const urn = element.entityUrn;
          if (urn) {
            leadUpdates[urn] = {
              update: {
                searchResult: element,
                profileUrl: getProfileUrl(urn),
              },
              deepMerge: true,
            };
          }
        }
        if (Object.keys(leadUpdates).length > 0) {
          await leadService.updateLeadsInStorage(leadUpdates);
        }
      }
    }

    if (msg.type === MessageType.PERSONAS_CAPTURED) {
      const data = msg.data as SalesApiPersonasResponse;
      const url = new URL(msg.url, BASE_URL);
      const targetCompanyId = url.searchParams.get('targetCompanyId');

      const storage = await storageService.getSession('personas');
      const personasStorage: PersonasStorage = (storage.personas || { general: [], byCompany: {} }) as PersonasStorage;

      if (targetCompanyId) {
        const companyUrn = `urn:li:fs_salesCompany:${targetCompanyId}`;
        personasStorage.byCompany[companyUrn] = data.elements;
      } else {
        personasStorage.general = data.elements;
      }

      await storageService.setSession({ personas: personasStorage });
    }
  }
}

export const leadSearchService = new LeadSearchService();
