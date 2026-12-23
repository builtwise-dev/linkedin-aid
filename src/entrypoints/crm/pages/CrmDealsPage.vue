<script setup lang="ts">
import { computed } from 'vue';
import CrmObjectViews from '@/entrypoints/crm/components/CrmObjectViews.vue';
import CrmDealsToolbar from '@/components/crm/CrmDealsToolbar.vue';
import CrmDealDialog from '@/components/crm/CrmDealDialog.vue';
import CrmPipelineDialog from '@/components/crm/CrmPipelineDialog.vue';
import { useCrmDealsList } from '@/composables/crm/useCrmDealsList';
import { useCrmObjectViewRoute } from '@/composables/crm/useCrmObjectViewRoute';
import type { CrmViewRecord } from '@/composables/crm/crmViewQuery';

const {
  selectedPipelineId,
  pipelines,
  activePipeline,
  companies,
  people,
  deals,
  objectId,
  recordLabel,
  defaultLayout,
  defaultGroupBy,
  defaultVisibleFields,
  viewFields,
  viewRecords,
  loading,
  error,
  retry,
  updateField,
  dealDialog,
  pipelineDialog,
  editingDeal,
  savingDeal,
  deletingDeal,
  creatingPipeline,
  deletingPipeline,
  openDeal,
  saveDeal,
  removeDeal,
  removeDeals,
  createPipeline,
  deletePipeline,
} = useCrmDealsList();

// New pipelines start from the stages of the workspace's default one.
const defaultStageNames = computed(
  () =>
    pipelines.value.find((pipeline) => pipeline.isDefault)?.stages.map((stage) => stage.name) ?? [],
);

const { viewId, openView } = useCrmObjectViewRoute('deals');

function recordSubtitle(record: CrmViewRecord) {
  return String(record.company ?? '');
}

async function removeSelected(records: Array<Record<string, unknown>>, clear: () => void) {
  const removed = await removeDeals(records.map((record) => String(record.id)));
  if (removed) clear();
}
</script>

<template>
  <CrmObjectViews
    :object-id="objectId"
    :view-id="viewId"
    object-label="Deals"
    object-icon="mdi-handshake-outline"
    :record-label="recordLabel"
    :record-subtitle="recordSubtitle"
    :fields="viewFields"
    :records="viewRecords"
    :default-layout="defaultLayout"
    :default-group-by="defaultGroupBy"
    :default-visible-fields="defaultVisibleFields"
    :loading="loading"
    :error="error?.message ?? ''"
    empty-message="Create a deal to track a revenue opportunity."
    @retry="retry"
    @open-view="openView"
    @update-record-field="updateField"
  >
    <template #header-actions>
      <CrmDealsToolbar
        v-model="selectedPipelineId"
        :pipelines="pipelines"
        :active-pipeline="activePipeline"
        :deal-count="deals.length"
        :company-count="companies.length"
        :deleting-pipeline="deletingPipeline"
        @create-pipeline="pipelineDialog = true"
        @delete-pipeline="deletePipeline"
        @create-deal="openDeal()"
      />
    </template>

    <template #record-name="{ label, subtitle }">
      <div class="d-flex align-center ga-3">
        <v-avatar color="primary" variant="tonal" size="32">
          <v-icon icon="mdi-handshake-outline" size="small" />
        </v-avatar>

        <div class="min-width-0">
          <div class="font-weight-medium text-truncate">{{ label }}</div>

          <div
            v-if="subtitle"
            class="text-body-small text-medium-emphasis text-truncate deal-subtitle"
          >
            {{ subtitle }}
          </div>
        </div>
      </div>
    </template>

    <template #bulk-actions="{ records, clear }">
      <v-btn
        color="error"
        variant="text"
        prepend-icon="mdi-delete-outline"
        class="text-none"
        :loading="deletingDeal"
        @click="removeSelected(records, clear)"
      >
        Delete
      </v-btn>
    </template>

    <template #actions="{ record }">
      <v-menu location="bottom end">
        <template #activator="{ props: menuProps }">
          <v-btn
            v-bind="menuProps"
            icon="mdi-dots-horizontal"
            variant="text"
            size="small"
            aria-label="Deal actions"
          />
        </template>

        <v-list density="compact">
          <v-list-item
            prepend-icon="mdi-pencil-outline"
            title="Edit deal"
            @click="openDeal(String(record.id))"
          />

          <v-divider class="my-1" />

          <v-list-item
            prepend-icon="mdi-delete-outline"
            title="Delete deal"
            base-color="error"
            :disabled="deletingDeal"
            @click="removeDeal(String(record.id))"
          />
        </v-list>
      </v-menu>
    </template>
  </CrmObjectViews>

  <CrmDealDialog
    v-model:open="dealDialog"
    :deal="editingDeal"
    :companies="companies"
    :people="people"
    :stages="activePipeline?.stages ?? []"
    :default-stage-id="activePipeline?.stages.find((stage) => stage.category === 'open')?.id ?? ''"
    :saving="savingDeal"
    @save="saveDeal"
  />

  <CrmPipelineDialog
    v-model:open="pipelineDialog"
    :initial-stages="defaultStageNames"
    :creating="creatingPipeline"
    @create="createPipeline"
  />
</template>

<style scoped>
.deal-subtitle {
  max-width: 280px;
}

.min-width-0 {
  min-width: 0;
}
</style>
