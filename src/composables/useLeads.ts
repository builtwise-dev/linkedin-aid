import { computed } from 'vue';
import { normalizeSalesNavigatorLeadUrl } from '@/helpers/url-helpers';
import { isSinglePersonaCompanySearch } from '@/helpers/search-session-helper';
import { normalizePersonaSearchId } from '@/helpers/urn';
import { useSearchSessions } from '@/composables/useSearchSessions';
import { useDataStore } from '@/store/data-store';
import { SearchSessionSource } from '@/types/linkedin/search/search';

export function useLeads(tabUrl?: string) {
  const { searchSessions, searchPageSearchSessions, getSearchSessionsByCompany } = useSearchSessions();
  const { leadsMap, loadData } = useDataStore();

  const leads = computed(() => {
    return Object.values(leadsMap.value).sort((a, b) => b.updatedAt - a.updatedAt);
  });

  const getLeadByUrn = (urn: string) => {
    return leadsMap.value[urn];
  };

  const companyUrns = computed(() => {
    const map: Record<string, Set<string>> = {};
    searchPageSearchSessions.value.forEach(s => {
      if (s.companyUrn) {
        if (!map[s.companyUrn]) map[s.companyUrn] = new Set();
        const set = map[s.companyUrn];
        Object.values(s.leadUrnsByPage).forEach(pageUrns => {
          pageUrns.forEach(urn => set.add(urn));
        });
      }
    });
    const result: Record<string, string[]> = {};
    for (const [urn, set] of Object.entries(map)) {
      result[urn] = Array.from(set);
    }
    return result;
  });

  const getLeadsByCompany = (companyUrn: string, includeAllSearchSessions = false) => {
    const set = new Set<string>();

    if (includeAllSearchSessions) {
      searchSessions.value
        .filter(s => s.companyUrn === companyUrn)
        .forEach(s => {
          Object.values(s.leadUrnsByPage).forEach(pageUrns => {
            pageUrns.forEach(urn => set.add(urn));
          });
        });
    } else {
      const leadUrns = companyUrns.value[companyUrn] || [];
      leadUrns.forEach(urn => set.add(urn));
    }

    // Also include leads that are currently at this company according to their search result
    leads.value.forEach(lead => {
      if (lead.searchResult?.currentPositions?.some(pos => pos.companyUrn === companyUrn)) {
        set.add(lead.entityUrn);
      }
    });

    return Array.from(set).map(urn => leadsMap.value[urn]).filter(Boolean);
  };

  const getLeadsByPersona = (companyUrn: string, personaId?: string) => {
    const normalizedPersonaId = personaId ? normalizePersonaSearchId(personaId) : undefined;
    const personaSearchSessions = getSearchSessionsByCompany(companyUrn).filter(s => {
      // The company page lists only its own people, while a full search can span several companies.
      if (s.source !== SearchSessionSource.COMPANY && !isSinglePersonaCompanySearch(s)) return false;

      if (normalizedPersonaId) {
        return s.personaId && normalizePersonaSearchId(s.personaId) === normalizedPersonaId;
      }
      return !!s.personaId;
    });
    const leadUrns = new Set<string>();
    personaSearchSessions.forEach(searchSession => {
      Object.values(searchSession.leadUrnsByPage).forEach(pageUrns => {
        pageUrns.forEach(urn => leadUrns.add(urn));
      });
    });
    return Array.from(leadUrns).map(urn => leadsMap.value[urn]).filter(Boolean);
  };

  const getSavedLeadsByCompany = (companyUrn: string) => {
    return getLeadsByCompany(companyUrn, true).filter(lead => lead.searchResult?.saved);
  };

  const currentUrlLead = computed(() => {
    if (!tabUrl) return null;
    const profileUrl = normalizeSalesNavigatorLeadUrl(tabUrl);
    return leads.value.find(lead => {
      if (!lead.profileUrl) return false;
      return normalizeSalesNavigatorLeadUrl(lead.profileUrl) === profileUrl;
    }) || null;
  });

  return {
    leads,
    currentUrlLead,
    getLeadByUrn,
    getLeadsByCompany,
    getLeadsByPersona,
    getSavedLeadsByCompany,
    loadLeads: loadData,
  };
}
