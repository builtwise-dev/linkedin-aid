<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useAuth } from '@/composables/useAuth';
import {
  useCrmCompaniesMutations,
  useCrmCompanySavedStatus,
  type SaveCrmCompanyInput,
} from '@/composables/crm/useCrmCompanies';
import { useCompanies } from '@/composables/useCompanies';
import { useLeads } from '@/composables/useLeads';
import { usePersonas } from '@/composables/usePersonas';
import { useSearchSessions } from '@/composables/useSearchSessions';
import { useDataStore } from '@/store/data-store';
import { getPersonaSearchIdFromUrn, normalizePersonaSearchId } from '@/helpers/urn';
import { getDisplayImageUrl } from '@/helpers/image-helper';
import { getCompanyChanges } from '@/helpers/crm-changes-helper';
import { selectCompanyChanges } from '@/helpers/crm-update-helper';
import { getCompanyDetails } from '@/helpers/crm-company-helper';
import { organizationUrnFromSalesUrn } from '@/helpers/crm-person-helper';
import CompanyPreview from '@/components/companies/CompanyPreview.vue';
import LeadPreviewList from '@/components/leads/LeadPreviewList.vue';
import AppSegmentedControl from '@/components/ui/AppSegmentedControl.vue';
import AppCheckbox from '@/components/ui/AppCheckbox.vue';
import AppCopyButton from '@/components/ui/AppCopyButton.vue';
import AppDivider from '@/components/ui/AppDivider.vue';
import AppSelect from '@/components/ui/AppSelect.vue';
import BulkCopyModal from '@/components/modals/BulkCopyModal.vue';
import CrmChangesDialog from '@/components/crm-indicators/CrmChangesDialog.vue';
import CrmSaveControl from '@/components/crm-indicators/CrmSaveControl.vue';
import { usePopupConfirm } from '@/entrypoints/popup/composables/usePopupConfirm';
import { SearchSessionSource } from '@/types/linkedin/search/search';

interface Props {
  /** Shows the company of this LinkedIn page. */
  tabUrl?: string;
  /** Shows this captured company, whatever page is open. */
  companyUrn?: string;
}
const props = defineProps<Props>();

const { companiesMap } = useDataStore();
const { currentUrlCompany } = useCompanies(props.tabUrl);
const currentCompany = computed(() =>
  props.companyUrn ? (companiesMap.value[props.companyUrn] ?? null) : currentUrlCompany.value,
);
const { user, loading: authLoading } = useAuth();
const { requestPopupConfirmation } = usePopupConfirm();
const { saveCompany, deleteCompany, savingCompany, removingCompany } = useCrmCompaniesMutations();
const saveMessage = ref('');
const saveError = ref(false);
const savedByMutationUrn = ref<string | null>(null);
const savedByMutationId = ref<string | null>(null);
const { getLeadsByCompany, getLeadsByPersona, getSavedLeadsByCompany } = useLeads(props.tabUrl);
const { getPersonasByCompany } = usePersonas();
const { getSearchSessionsByCompany } = useSearchSessions();

const activeTab = ref('persona');
const tabs = [
  { label: 'By Persona', value: 'persona' },
  { label: 'All Leads', value: 'all' },
  { label: 'Saved', value: 'saved' },
];

const selectedPersonaId = ref('');

// The CRM stores the organization URN, which positions of saved people use too.
const crmCompanyUrn = computed(() =>
  organizationUrnFromSalesUrn(currentCompany.value?.entityUrn),
);
const {
  isSaved: apiCompanyIsSaved,
  recordId: savedCompanyId,
  record: savedCompany,
  refetch: refetchCompanyStatus,
  loading: companyStatusLoading,
  error: companyStatusError,
} = useCrmCompanySavedStatus(
  crmCompanyUrn,
  computed(() => !!user.value && !!crmCompanyUrn.value),
);
const isCompanySaved = computed(
  () => savedByMutationUrn.value === currentCompany.value?.entityUrn || apiCompanyIsSaved.value,
);
const locallyRemovedCompanyUrn = ref<string | null>(null);
const crmCompanySaved = computed(
  () =>
    isCompanySaved.value && locallyRemovedCompanyUrn.value !== currentCompany.value?.entityUrn,
);

const validWebUrl = (value?: string | null) =>
  value && /^https?:\/\//i.test(value) ? value : undefined;

const saveInput = computed((): SaveCrmCompanyInput | null => {
  const company = currentCompany.value;
  const name = company?.main?.name;
  const linkedinUrn = crmCompanyUrn.value;
  if (!company || !name || !linkedinUrn) return null;

  return {
    linkedinUrn,
    name,
    profileUrl: validWebUrl(company.profileUrl || company.main?.flagshipCompanyUrl),
    ...getCompanyDetails(company),
    logoUrl: validWebUrl(getDisplayImageUrl(company.main?.companyPictureDisplayImage as any)),
  };
});

const showChanges = ref(false);
const changes = computed(() =>
  crmCompanySaved.value && savedCompany.value && saveInput.value
    ? getCompanyChanges(savedCompany.value, saveInput.value)
    : [],
);

/** Saves the company, or only the selected changes of a saved one. */
const saveCurrentCompany = async (selectedKeys?: string[]) => {
  const company = currentCompany.value;
  const input =
    selectedKeys && savedCompany.value && saveInput.value
      ? selectCompanyChanges(savedCompany.value, saveInput.value, selectedKeys)
      : saveInput.value;
  if (!company || !input || !user.value) return;

  saveMessage.value = '';
  saveError.value = false;
  try {
    const result = await saveCompany({ variables: { input } });
    savedByMutationUrn.value = company.entityUrn;
    savedByMutationId.value = result?.data?.saveCompany.id || null;
    locallyRemovedCompanyUrn.value = null;
    saveMessage.value = '';
  } catch (error) {
    saveError.value = true;
    saveMessage.value =
      error instanceof Error ? error.message : 'Could not save this company to CRM.';
    return;
  } finally {
    showChanges.value = false;
  }

  // Compare with what is saved now; a failed lookup shows as the status error.
  await refetchCompanyStatus()?.catch(() => undefined);
};

const removeCurrentCompany = async () => {
  const companyId = savedByMutationId.value || savedCompanyId.value;
  if (!companyId) return;

  saveMessage.value = '';
  saveError.value = false;
  try {
    await requestPopupConfirmation(
      {
        title: 'Remove company?',
        message: 'Remove this company from your CRM?',
        confirmText: 'Remove',
        destructive: true,
      },
      async () => {
        await deleteCompany({ variables: { companyId } });
        locallyRemovedCompanyUrn.value = currentCompany.value?.entityUrn || null;
        savedByMutationUrn.value = null;
        savedByMutationId.value = null;
      },
    );
  } catch (error) {
    saveError.value = true;
    saveMessage.value =
      error instanceof Error ? error.message : 'Could not remove this company from CRM.';
  }
};

const companyPersonas = computed(() => {
  if (!currentCompany.value) return [];
  return getPersonasByCompany(currentCompany.value.entityUrn);
});

const companySearchSessions = computed(() => {
  const companyUrn = currentCompany.value?.entityUrn;
  if (!companyUrn) return [];
  return companyUrn ? getSearchSessionsByCompany(companyUrn) : [];
});

const currentSearchSessionHeroCard = computed(() => {
  const searchSessionByPersona =
    activeTab.value === 'persona' && companySearchSessions.value.find((s) => s.personaId);
  const searchSession =
    searchSessionByPersona || companySearchSessions.value.find((s) => s.heroCard);
  return searchSession?.heroCard;
});

const personaOptions = computed(() => {
  const options: { label: string; value: string; leadCount: number }[] = [];
  companyPersonas.value.forEach((p) => {
    try {
      const id = getPersonaSearchIdFromUrn(p.personaUrn);
      options.push({
        label: p.personaName,
        value: id,
        leadCount: p.personaLeadInsight?.count ?? 0,
      });
    } catch (e) {
      console.error('Failed to parse persona URN', p.personaUrn);
    }
  });

  if (options.length > 0 && !selectedPersonaId.value) {
    const latestPersonaSearchSession = companySearchSessions.value.find((s) => s.personaId); // Already sorted by updatedAt in useSearchSessions
    if (latestPersonaSearchSession && latestPersonaSearchSession.personaId) {
      selectedPersonaId.value = latestPersonaSearchSession.personaId;
    } else {
      selectedPersonaId.value = options[0].value;
    }
  }

  return options;
});

const companyLeads = computed(() => {
  if (!currentCompany.value) return [];
  const urn = currentCompany.value.entityUrn;

  if (activeTab.value === 'persona') {
    return getLeadsByPersona(urn, selectedPersonaId.value);
  }
  if (activeTab.value === 'saved') {
    return getSavedLeadsByCompany(urn);
  }
  return getLeadsByCompany(urn, true);
});

/** How many leads LinkedIn lists for the selected persona, or 0 when unknown. */
const personaLeadsTotal = computed(() => {
  const personaId = selectedPersonaId.value;
  if (!personaId) return 0;

  const personaCount = personaOptions.value.find((o) => o.value === personaId)?.leadCount ?? 0;
  const latestSearchSession = companySearchSessions.value.find(
    (s) =>
      s.source === SearchSessionSource.COMPANY &&
      s.personaId &&
      normalizePersonaSearchId(s.personaId) === personaId,
  );

  // A captured list can be narrowed by more filters, so its total may be the smaller one.
  return Math.max(personaCount, latestSearchSession?.total ?? 0);
});

/** Loaded leads out of the total, when one is known: "25/143", "25/~1,200" or "25". */
const loadedLeadsCount = computed(() => {
  const loaded = companyLeads.value.length;
  const label = loaded.toLocaleString();

  if (activeTab.value === 'persona') {
    const total = personaLeadsTotal.value;
    return {
      label: total > 0 && total >= loaded ? `${label}/${total.toLocaleString()}` : label,
    };
  }

  // LinkedIn gives no total for all leads, so the headcount is the closest estimate.
  const employeeCount = currentCompany.value?.extra?.employeeCount ?? 0;
  if (activeTab.value === 'all' && employeeCount > 0 && employeeCount >= loaded) {
    return {
      label: `${label}/~${employeeCount.toLocaleString()}`,
      tooltip: 'Approximate total, based on the company’s headcount on LinkedIn.',
    };
  }

  return { label };
});

/** How many leads of the selected persona are not loaded yet, or 0 when unknown. */
const missingPersonaLeads = computed(() =>
  activeTab.value === 'persona'
    ? Math.max(personaLeadsTotal.value - companyLeads.value.length, 0)
    : 0,
);

/** Closes the list with what is still missing from it. */
const moreLeadsMessage = computed(() => {
  const missing = missingPersonaLeads.value;
  if (missing > 0) {
    return `${missing.toLocaleString()} more ${missing === 1 ? 'lead' : 'leads'} on LinkedIn. Browse this persona’s list to load more.`;
  }

  // Only all leads have an approximate total, which cannot tell how many are missing.
  const employeeCount = currentCompany.value?.extra?.employeeCount ?? 0;
  if (activeTab.value === 'all' && employeeCount > companyLeads.value.length) {
    return 'More leads may be on LinkedIn. Browse the company’s people to load them.';
  }

  return '';
});

const selectedUrns = ref<Set<string>>(new Set());

const selectedLeads = computed(() => {
  return companyLeads.value.filter((l) => selectedUrns.value.has(l.entityUrn));
});

const isAllSelected = computed(() => {
  if (companyLeads.value.length === 0) return false;
  return companyLeads.value.every((l) => selectedUrns.value.has(l.entityUrn));
});

const toggleLeadSelection = (urn: string, selected: boolean) => {
  if (selected) {
    selectedUrns.value.add(urn);
  } else {
    selectedUrns.value.delete(urn);
  }
};

const toggleAllSelection = (selected: boolean) => {
  companyLeads.value.forEach((l) => {
    if (selected) {
      selectedUrns.value.add(l.entityUrn);
    } else {
      selectedUrns.value.delete(l.entityUrn);
    }
  });
};

const showBulkCopyModal = ref(false);
const copySucceeded = ref(false);
const copiedLeadCount = ref(0);
let copySuccessTimeout: ReturnType<typeof setTimeout> | undefined;

const copySelected = () => {
  if (selectedLeads.value.length === 0) return;
  copySucceeded.value = false;
  if (copySuccessTimeout) clearTimeout(copySuccessTimeout);
  showBulkCopyModal.value = true;
};

const showCopySuccess = (count: number) => {
  copySucceeded.value = true;
  copiedLeadCount.value = count;
  copySuccessTimeout = setTimeout(() => {
    copySucceeded.value = false;
  }, 800);
};

watch([activeTab, selectedPersonaId, () => props.tabUrl], () => {
  selectedUrns.value.clear();
});
</script>

<template>
  <div class="company-page">
    <div v-if="currentCompany">
      <CompanyPreview :company="currentCompany" :bordered="false" accordion>
        <template #append>
          <CrmSaveControl
            :authenticated="!!user"
            :auth-loading="authLoading"
            :checking="companyStatusLoading"
            :saving="savingCompany"
            :saved="crmCompanySaved"
            :removing="removingCompany"
            :status-error="companyStatusError?.message || ''"
            :message="saveMessage"
            :message-error="saveError"
            :changes="changes"
            class="mt-3"
            @save="saveCurrentCompany()"
            @unsave="removeCurrentCompany"
            @review="showChanges = true"
          />
        </template>
      </CompanyPreview>
      <AppDivider />

      <div class="leads-section mt-4">
        <div class="leads-header">
          <h4>
            Loaded leads
            <span
              v-if="loadedLeadsCount.tooltip"
              class="approximate-count"
              tabindex="0"
              aria-describedby="approximate-count-tooltip"
            >
              ({{ loadedLeadsCount.label }})

              <span id="approximate-count-tooltip" class="count-tooltip" role="tooltip">
                {{ loadedLeadsCount.tooltip }}
              </span>
            </span>
            <span v-else :class="{ 'partial-count': missingPersonaLeads > 0 }">
              ({{ loadedLeadsCount.label }})
            </span>
          </h4>
          <AppSegmentedControl v-model="activeTab" :options="tabs" />
        </div>

        <div v-if="activeTab === 'persona' && personaOptions.length > 0" class="persona-selector">
          <AppSelect
            v-model="selectedPersonaId"
            label="Filter by Persona:"
            :items="personaOptions"
            row
          />
        </div>

        <div v-if="companyLeads.length > 0" class="selection-actions">
          <AppCheckbox
            :model-value="isAllSelected"
            label="Select All"
            @update:model-value="toggleAllSelection"
          />
          <AppCopyButton
            :label="`${copySucceeded ? 'Copied' : 'Copy'} Selected (${selectedLeads.length})`"
            :primary="true"
            :disabled="selectedLeads.length === 0"
            :copied="copySucceeded"
            size="sm"
            @click="copySelected"
          />
        </div>

        <LeadPreviewList
          v-if="companyLeads.length > 0"
          :leads="companyLeads"
          :selected-urns="selectedUrns"
          @update:selected="toggleLeadSelection"
        />
        <div v-else class="no-leads">No leads loaded for this category yet.</div>

        <p v-if="companyLeads.length > 0 && moreLeadsMessage" class="more-leads">
          {{ moreLeadsMessage }}
        </p>
      </div>
    </div>
    <div v-else class="no-data">
      No company collected yet. Navigate to a Sales Navigator company profile to collect data.
    </div>

    <CrmChangesDialog
      v-if="currentCompany && showChanges"
      v-model:show="showChanges"
      :changes="changes"
      :captured-at="currentCompany.updatedAt"
      :record-updated-at="savedCompany?.updatedAt"
      :saving="savingCompany"
      note="Updating also refreshes the logo."
      @update="saveCurrentCompany"
    />

    <BulkCopyModal
      v-if="showBulkCopyModal"
      v-model:show="showBulkCopyModal"
      :leads="selectedLeads"
      :hero-card="currentSearchSessionHeroCard"
      @copied="showCopySuccess"
    />
  </div>
</template>

<style scoped>
.company-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.leads-section {
  padding: 0 12px 12px;
}

.leads-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  gap: 8px;
}

.leads-header h4 {
  margin: 0;
  font-size: 0.95em;
  color: #333;
  white-space: nowrap;
}

.partial-count {
  color: #b45309;
}

.approximate-count {
  position: relative;
  cursor: help;
  text-decoration: underline dotted;
  text-underline-offset: 3px;
}

.count-tooltip {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 10;
  display: block;
  width: max-content;
  /* Narrow enough to stay clear of the popup's left edge when centered. */
  max-width: 180px;
  white-space: normal;
  padding: 6px 8px;
  border-radius: 6px;
  background: #1e293b;
  color: #fff;
  font-size: 0.75rem;
  font-weight: 400;
  line-height: 1.4;
  text-align: center;
  visibility: hidden;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s;
}

.approximate-count:hover .count-tooltip,
.approximate-count:focus-visible .count-tooltip {
  visibility: visible;
  opacity: 1;
}

.selection-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  padding: 0 4px;
}

.persona-selector {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  padding: 8px;
  background: #f8fafc;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
}

.more-leads {
  margin: 8px 0 0;
  padding: 12px;
  text-align: center;
  color: #64748b;
  font-size: 0.85em;
  border: 1px dashed #e2e8f0;
  border-radius: 8px;
}

.no-leads {
  padding: 20px;
  text-align: center;
  color: #666;
  font-size: 0.9em;
  background: #f9fafb;
  border-radius: 4px;
  border: 1px dashed #e2e8f0;
}
</style>
