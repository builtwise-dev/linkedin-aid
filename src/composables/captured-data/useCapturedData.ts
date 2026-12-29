import { computed, inject, provide, ref, type InjectionKey } from 'vue';
import { useDataStore } from '@/store/data-store';
import { usePersonas } from '@/composables/usePersonas';
import {
  matchesLead,
  matchesLeadName,
  matchesCompany,
  matchesSearchSession,
  matchesConnectionRequest,
} from '@/helpers/entity-search-helper';
import type { Lead } from '@/types/linkedin/lead/lead';
import type { Company } from '@/types/linkedin/company/company';
import type { SearchSession } from '@/types/linkedin/search/search';
import type { CompaniesMap } from '@/store/data-store';

const createCapturedData = () => {
  const {
    leadsMap,
    companiesMap,
    searchSessionsMap,
    leadPositionRelationsMap,
    connectionRequests: storedConnectionRequests,
  } = useDataStore();
  const { getPersonaName } = usePersonas();

  const searchQuery = ref('');

  const leads = computed(() => {
    const all = Object.values(leadsMap.value).sort((a, b) => b.updatedAt - a.updatedAt);
    return all.filter((lead) =>
      matchesLead(
        lead as Lead,
        searchQuery.value,
        leadPositionRelationsMap.value,
        companiesMap.value as CompaniesMap,
      ),
    );
  });

  const companies = computed(() => {
    const all = Object.values(companiesMap.value).sort((a, b) => b.updatedAt - a.updatedAt);
    return all.filter((company) => matchesCompany(company as Company, searchQuery.value));
  });

  /** Every lead matched by name is already among the leads found by the wider search. */
  const leadUrnsMatchingName = computed(() => {
    const query = searchQuery.value;
    if (!query) return new Set<string>();

    return new Set(
      leads.value
        .filter((lead) => matchesLeadName(lead as Lead, query))
        .map((lead) => lead.entityUrn),
    );
  });

  const searchSessions = computed(() => {
    const all = Object.values(searchSessionsMap.value).sort((a, b) => b.updatedAt - a.updatedAt);
    return all.filter((searchSession) =>
      matchesSearchSession(
        searchSession as SearchSession,
        searchQuery.value,
        searchSession.companyUrn && companiesMap.value[searchSession.companyUrn]?.main?.name,
        leadUrnsMatchingName.value,
        getPersonaName(searchSession),
      ),
    );
  });

  const connectionRequests = computed(() =>
    storedConnectionRequests.value
      .filter((request) => matchesConnectionRequest(request, searchQuery.value))
      .sort((a, b) => b.sentAt - a.sentAt),
  );

  const showDetailModal = ref(false);
  const selectedEntity = ref<Lead | Company | SearchSession | null>(null);

  const openDetail = (entity: Lead | Company | SearchSession) => {
    selectedEntity.value = entity;
    showDetailModal.value = true;
  };

  const showRelationModal = ref(false);
  const selectedLeadForRelation = ref<Lead | null>(null);

  const openRelationModal = (lead: Lead) => {
    selectedLeadForRelation.value = lead;
    showRelationModal.value = true;
  };

  return {
    searchQuery,
    leads,
    companies,
    searchSessions,
    leadUrnsMatchingName,
    connectionRequests,
    showDetailModal,
    selectedEntity,
    openDetail,
    showRelationModal,
    selectedLeadForRelation,
    openRelationModal,
  };
};

const capturedDataKey: InjectionKey<ReturnType<typeof createCapturedData>> = Symbol('capturedData');

/** Shares one search and one set of dialogs between the captured data tabs. */
export const provideCapturedData = () => {
  const capturedData = createCapturedData();
  provide(capturedDataKey, capturedData);

  return capturedData;
};

export const useCapturedData = () => {
  const capturedData = inject(capturedDataKey);
  if (!capturedData) throw new Error('useCapturedData must be used inside the captured data page.');

  return capturedData;
};
