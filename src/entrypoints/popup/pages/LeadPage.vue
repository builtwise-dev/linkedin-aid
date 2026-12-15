<script setup lang="ts">
import { computed, ref } from 'vue';
import { useLeads } from '@/composables/useLeads';
import { useAuth } from '@/composables/useAuth';
import { useCrmPeopleMutations, useCrmPersonStatus } from '@/composables/crm/useCrmPeople';
import { buildSavePersonInput, getLeadPersonIds } from '@/helpers/crm-person-helper';
import CrmSaveControl from '@/components/crm-indicators/CrmSaveControl.vue';
import LeadPreview from '../../../components/leads/LeadPreview.vue';
import { usePopupConfirm } from '@/entrypoints/popup/composables/usePopupConfirm';

interface Props {
  tabUrl: string;
}
const props = defineProps<Props>();

const { currentUrlLead } = useLeads(props.tabUrl);
const { user, loading: authLoading } = useAuth();
const { requestPopupConfirmation } = usePopupConfirm();
const { savePerson, deletePerson, savingPerson, removingPerson } = useCrmPeopleMutations();
const saveMessage = ref('');
const saveError = ref(false);
const savedByMutationUrn = ref<string | null>(null);
const savedByMutationId = ref<string | null>(null);
const {
  isSaved: apiIsSaved,
  recordId: personId,
  loading: statusLoading,
  error: statusError,
} = useCrmPersonStatus(
  computed(() => (currentUrlLead.value ? getLeadPersonIds(currentUrlLead.value) : {})),
  computed(() => !!user.value),
);
const isSaved = computed(
  () => savedByMutationUrn.value === currentUrlLead.value?.entityUrn || apiIsSaved.value,
);
const locallyRemovedUrn = ref<string | null>(null);
const crmSaved = computed(
  () => isSaved.value && locallyRemovedUrn.value !== currentUrlLead.value?.entityUrn,
);

const saveCurrentLead = async () => {
  const lead = currentUrlLead.value;
  if (!lead || !user.value) return;

  saveMessage.value = '';
  saveError.value = false;

  const input = buildSavePersonInput(lead);
  if (!input) {
    saveError.value = true;
    saveMessage.value = 'Open the full lead profile so it can be identified, then try again.';
    return;
  }

  try {
    const result = await savePerson({ variables: { input } });
    savedByMutationUrn.value = lead.entityUrn;
    savedByMutationId.value = result?.data?.savePerson.id || null;
    locallyRemovedUrn.value = null;
    saveMessage.value = '';
  } catch (error) {
    saveError.value = true;
    saveMessage.value =
      error instanceof Error ? error.message : 'Could not save this person to CRM.';
  }
};

const removeCurrentLead = async () => {
  const leadId = savedByMutationId.value || personId.value;
  if (!leadId) return;

  saveMessage.value = '';
  saveError.value = false;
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
        locallyRemovedUrn.value = currentUrlLead.value?.entityUrn || null;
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
      v-if="currentUrlLead"
      :authenticated="!!user"
      :auth-loading="authLoading"
      :checking="statusLoading"
      :saving="savingPerson"
      :saved="crmSaved"
      :removing="removingPerson"
      :status-error="statusError?.message || ''"
      :message="saveMessage"
      :message-error="saveError"
      class="mb-2"
      @save="saveCurrentLead"
      @unsave="removeCurrentLead"
    />

    <LeadPreview v-if="currentUrlLead" :lead="currentUrlLead" />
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
