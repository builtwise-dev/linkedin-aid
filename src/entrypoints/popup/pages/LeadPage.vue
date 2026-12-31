<script setup lang="ts">
import { computed, ref } from 'vue';
import { useLeads } from '@/composables/useLeads';
import { useAuth } from '@/composables/useAuth';
import { useDataStore } from '@/store/data-store';
import { useCrmPeopleMutations, useCrmPersonStatus } from '@/composables/crm/useCrmPeople';
import { buildSavePersonInput, getLeadPersonIds } from '@/helpers/crm-person-helper';
import { outdatedPrimaryCompany } from '@/helpers/crm-company-relationship-helper';
import { notifyCrmRecordChanged } from '@/helpers/crm-page-helper';
import { getPersonChanges } from '@/helpers/crm-changes-helper';
import { selectPersonChanges } from '@/helpers/crm-update-helper';
import CrmChangesDialog from '@/components/crm-indicators/CrmChangesDialog.vue';
import CrmSaveControl from '@/components/crm-indicators/CrmSaveControl.vue';
import LeadPreview from '../../../components/leads/LeadPreview.vue';
import { usePopupConfirm } from '@/entrypoints/popup/composables/usePopupConfirm';

interface Props {
  /** Shows the lead of this LinkedIn page. */
  tabUrl?: string;
  /** Shows this captured lead, whatever page is open. */
  leadUrn?: string;
}
const props = defineProps<Props>();

const { currentUrlLead, getLeadByUrn } = useLeads(props.tabUrl);
const currentLead = computed(() =>
  props.leadUrn ? (getLeadByUrn(props.leadUrn) ?? null) : currentUrlLead.value,
);
const { leadPositionRelationsMap, companiesMap } = useDataStore();
const { user, loading: authLoading } = useAuth();
const { requestPopupConfirmation } = usePopupConfirm();
const { savePerson, deletePerson, savingPerson, removingPerson } = useCrmPeopleMutations();
const saveMessage = ref('');
const saveError = ref(false);
const saveWarning = ref(false);
const savedByMutationUrn = ref<string | null>(null);
const savedByMutationId = ref<string | null>(null);
const {
  isSaved: apiIsSaved,
  recordId: personId,
  record: savedPerson,
  refetch: refetchStatus,
  loading: statusLoading,
  error: statusError,
} = useCrmPersonStatus(
  computed(() => (currentLead.value ? getLeadPersonIds(currentLead.value) : {})),
  computed(() => !!user.value),
);
const isSaved = computed(
  () => savedByMutationUrn.value === currentLead.value?.entityUrn || apiIsSaved.value,
);
const locallyRemovedUrn = ref<string | null>(null);
const crmSaved = computed(
  () => isSaved.value && locallyRemovedUrn.value !== currentLead.value?.entityUrn,
);

const saveInput = computed(() =>
  currentLead.value
    ? buildSavePersonInput(currentLead.value, {
        relations: leadPositionRelationsMap.value,
        companies: companiesMap.value,
      })
    : null,
);

const showChanges = ref(false);
const changes = computed(() =>
  crmSaved.value && savedPerson.value && saveInput.value
    ? getPersonChanges(savedPerson.value, saveInput.value)
    : [],
);

/** Saves the lead, or only the selected changes of a saved one. */
const saveCurrentLead = async (selectedKeys?: string[]) => {
  const lead = currentLead.value;
  if (!lead || !user.value) return;

  saveMessage.value = '';
  saveError.value = false;
  saveWarning.value = false;

  const input =
    selectedKeys && savedPerson.value && saveInput.value
      ? selectPersonChanges(savedPerson.value, saveInput.value, selectedKeys)
      : saveInput.value;
  if (!input) {
    saveError.value = true;
    saveMessage.value = 'Open the full lead profile so it can be identified, then try again.';
    return;
  }

  try {
    const result = await savePerson({ variables: { input } });
    savedByMutationUrn.value = lead.entityUrn;
    savedByMutationId.value = result?.data?.savePerson.id || null;
    notifyCrmRecordChanged();
    locallyRemovedUrn.value = null;

    // A primary company chosen by hand stays, so point out that the lead left it.
    const outdated = outdatedPrimaryCompany(result?.data?.savePerson.companyRelationships ?? []);
    saveWarning.value = !!outdated;
    saveMessage.value = outdated
      ? `${outdated.company.name} is still the primary company, but this lead no longer works there. You can change it in the CRM.`
      : '';
  } catch (error) {
    saveError.value = true;
    saveMessage.value =
      error instanceof Error ? error.message : 'Could not save this person to CRM.';
    return;
  } finally {
    showChanges.value = false;
  }

  // Compare with what is saved now; a failed lookup shows as the status error.
  await refetchStatus()?.catch(() => undefined);
};

const removeCurrentLead = async () => {
  const leadId = savedByMutationId.value || personId.value;
  if (!leadId) return;

  saveMessage.value = '';
  saveError.value = false;
  saveWarning.value = false;
  try {
    await requestPopupConfirmation(
      {
        title: 'Remove person?',
        message: 'Remove this person from your CRM?',
        confirmText: 'Remove',
        destructive: true,
      },
      async () => {
        await deletePerson({ variables: { personId: leadId } });
        notifyCrmRecordChanged();
        locallyRemovedUrn.value = currentLead.value?.entityUrn || null;
        savedByMutationUrn.value = null;
        savedByMutationId.value = null;
      },
    );
  } catch (error) {
    saveError.value = true;
    saveMessage.value =
      error instanceof Error ? error.message : 'Could not remove this person from CRM.';
  }
};
</script>

<template>
  <div class="lead-page">
    <CrmSaveControl
      v-if="currentLead"
      :authenticated="!!user"
      :auth-loading="authLoading"
      :checking="statusLoading"
      :saving="savingPerson"
      :saved="crmSaved"
      :removing="removingPerson"
      :status-error="statusError?.message || ''"
      :message="saveMessage"
      :message-error="saveError"
      :message-warning="saveWarning"
      :changes="changes"
      class="mb-2"
      @save="saveCurrentLead()"
      @unsave="removeCurrentLead"
      @review="showChanges = true"
    />

    <CrmChangesDialog
      v-if="currentLead && showChanges"
      v-model:show="showChanges"
      :changes="changes"
      :captured-at="currentLead.updatedAt"
      :record-updated-at="savedPerson?.updatedAt"
      :saving="savingPerson"
      note="Updating also refreshes the photo and fills in missing details of the companies."
      @update="saveCurrentLead"
    />

    <LeadPreview v-if="currentLead" :lead="currentLead" />
    <div v-else class="no-data">
      No leads collected yet. Navigate to a Sales Navigator lead profile to collect data.
    </div>
  </div>
</template>

<style scoped>
.lead-page {
  padding: 10px;
}
</style>
