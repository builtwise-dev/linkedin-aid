<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { DragEndEvent } from '@dnd-kit/vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@vue/apollo-composable';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import CrmDealsToolbar from '@/components/crm/CrmDealsToolbar.vue';
import CrmDealsBoard from '@/components/crm/CrmDealsBoard.vue';
import CrmDealDialog from '@/components/crm/CrmDealDialog.vue';
import CrmPipelineDialog from '@/components/crm/CrmPipelineDialog.vue';
import type {
  Deal,
  DealFormValues,
  DealPerson,
  DealPipeline,
  PipelineFormValues,
} from '@/types/crm/deals';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import dealsSource from '@/graphql/operations/crm-deals.graphql?raw';
import saveDealSource from '@/graphql/operations/save-crm-deal.graphql?raw';
import moveDealSource from '@/graphql/operations/move-crm-deal.graphql?raw';
import deleteDealSource from '@/graphql/operations/delete-crm-deal.graphql?raw';
import createPipelineSource from '@/graphql/operations/create-crm-pipeline.graphql?raw';
import deletePipelineSource from '@/graphql/operations/delete-crm-pipeline.graphql?raw';

interface WorkspaceData {
  salesPipelines: DealPipeline[];
  dealsList: Deal[];
  companies: { id: string; name: string }[];
  people: DealPerson[];
}

const selectedPipelineId = ref('');
const query = useQuery<WorkspaceData, { pipelineId: string | null }>(
  gql(dealsSource) as DocumentNode,
  {
    variables: () => ({ pipelineId: selectedPipelineId.value || null }),
    fetchPolicy: 'network-only',
  },
);
const pipelines = computed(() => query.result.value?.salesPipelines ?? []);
const companies = computed(() => query.result.value?.companies ?? []);
const people = computed(() => query.result.value?.people ?? []);
const activePipeline = computed(
  () =>
    pipelines.value.find((pipeline) => pipeline.id === selectedPipelineId.value) ??
    pipelines.value[0],
);
const stageOverrides = ref<Record<string, string>>({});
const deals = computed(() => {
  const stages = activePipeline.value?.stages ?? [];
  return (query.result.value?.dealsList ?? [])
    .filter((deal) => deal.pipelineId === selectedPipelineId.value)
    .map((deal) => {
      const stageId = stageOverrides.value[deal.id];
      if (!stageId || stageId === deal.stageId) return deal;
      return {
        ...deal,
        stageId,
        stage: stages.find((stage) => stage.id === stageId) ?? deal.stage,
      };
    });
});
watch(
  pipelines,
  (items) => {
    if (!selectedPipelineId.value && items.length)
      selectedPipelineId.value = items.find((item) => item.isDefault)?.id ?? items[0].id;
  },
  { immediate: true },
);

const saveMutation = useMutation<{ saveDeal: { id: string } }, { input: Record<string, unknown> }>(
  gql(saveDealSource) as DocumentNode,
);
const moveMutation = useMutation<
  { moveDealToStage: { id: string } },
  { dealId: string; stageId: string }
>(gql(moveDealSource) as DocumentNode);
const deleteMutation = useMutation<{ deleteDeal: boolean }, { dealId: string }>(
  gql(deleteDealSource) as DocumentNode,
);
const pipelineMutation = useMutation<
  { createSalesPipeline: DealPipeline },
  { name: string; stages: string[] }
>(gql(createPipelineSource) as DocumentNode);
const pipelineDeleteMutation = useMutation<
  { deleteSalesPipeline: boolean },
  { pipelineId: string }
>(gql(deletePipelineSource) as DocumentNode);
const dealDialog = ref(false);
const pipelineDialog = ref(false);
const editingDeal = ref<Deal | null>(null);
const { notifySuccess, notifyError, errorText } = useSnackbar();
const busy = computed(
  () => saveMutation.loading.value || moveMutation.loading.value || deleteMutation.loading.value,
);

function openDeal(deal?: Deal) {
  editingDeal.value = deal ?? null;
  dealDialog.value = true;
}

async function saveDeal(values: DealFormValues) {
  if (!values.title.trim() || !values.companyId || !values.stageId || !activePipeline.value) return;
  const isEdit = !!editingDeal.value;
  try {
    await saveMutation.mutate({
      variables: {
        input: {
          ...(editingDeal.value ? { id: editingDeal.value.id } : {}),
          title: values.title.trim(),
          companyId: values.companyId,
          pipelineId: activePipeline.value.id,
          stageId: values.stageId,
          description: values.description || undefined,
          amount: values.amount || undefined,
          currency: values.currency.trim().toUpperCase(),
          expectedCloseAt: values.expectedCloseAt
            ? new Date(`${values.expectedCloseAt}T12:00:00.000Z`).toISOString()
            : undefined,
          personIds: values.personIds,
        },
      },
    });
    dealDialog.value = false;
    notifySuccess(isEdit ? 'Deal updated.' : 'Deal created.');
    await query.refetch();
  } catch (error) {
    notifyError(errorText(error, 'Could not save deal.'));
  }
}

async function moveDeal(deal: Deal, targetStageId: string) {
  if (deal.stageId === targetStageId) return;
  const previousStageId = deal.stageId;
  stageOverrides.value = { ...stageOverrides.value, [deal.id]: targetStageId };
  try {
    await moveMutation.mutate({ variables: { dealId: deal.id, stageId: targetStageId } });
    const targetStage = activePipeline.value?.stages.find((stage) => stage.id === targetStageId);
    notifySuccess(targetStage ? `Deal moved to ${targetStage.name}.` : 'Deal moved.');
  } catch (error) {
    const nextOverrides = { ...stageOverrides.value };
    if (nextOverrides[deal.id] === targetStageId) {
      if (previousStageId === deal.stageId) delete nextOverrides[deal.id];
      else nextOverrides[deal.id] = previousStageId;
      stageOverrides.value = nextOverrides;
    }
    notifyError(errorText(error, 'Could not move deal.'));
  }
}

const { confirmAction } = useConfirmDialog();

async function removeDeal(deal: Deal) {
  if (
    !(await confirmAction({
      title: `Delete “${deal.title}”?`,
      message: 'This deal will be permanently deleted.',
      confirmText: 'Delete',
    }))
  )
    return;
  try {
    await deleteMutation.mutate({ variables: { dealId: deal.id } });
    notifySuccess('Deal deleted.');
    await query.refetch();
  } catch (error) {
    notifyError(errorText(error, 'Could not delete deal.'));
  }
}

async function createPipeline(values: PipelineFormValues) {
  try {
    const result = await pipelineMutation.mutate({
      variables: values,
    });
    const created = result?.data?.createSalesPipeline;
    await query.refetch();
    if (created) selectedPipelineId.value = created.id;
    pipelineDialog.value = false;
    notifySuccess('Pipeline created.');
  } catch (error) {
    notifyError(errorText(error, 'Could not create pipeline.'));
  }
}

async function deletePipeline() {
  const pipeline = activePipeline.value;
  if (!pipeline || pipeline.isDefault) return;
  if (deals.value.length > 0) {
    notifyError('Move or delete all deals in this pipeline before deleting it.');
    return;
  }
  if (
    !(await confirmAction({
      title: `Delete pipeline “${pipeline.name}”?`,
      message: 'This pipeline and its stages will be permanently deleted.',
      confirmText: 'Delete',
    }))
  )
    return;
  try {
    await pipelineDeleteMutation.mutate({ variables: { pipelineId: pipeline.id } });
    selectedPipelineId.value = '';
    notifySuccess('Pipeline deleted.');
    await query.refetch();
  } catch (error) {
    notifyError(errorText(error, 'Could not delete pipeline.'));
  }
}

async function handleDragEnd(event: DragEndEvent) {
  if (event.canceled) return;
  const dealId = event.operation.source?.data.dealId;
  const targetStageId = event.operation.target?.data.stageId;
  const deal = deals.value.find((item) => item.id === dealId);
  if (deal && typeof targetStageId === 'string') await moveDeal(deal, targetStageId);
}
</script>

<template>
  <v-container fluid class="deals-page d-flex flex-column fill-height">
    <CrmPageHeading
      eyebrow="REVENUE"
      title="Deals"
      description="Track revenue opportunities by company, people involved, and pipeline stage."
      class="flex-grow-0"
    />
    <v-alert
      v-if="query.error.value"
      type="error"
      variant="tonal"
      class="deals-alert mb-4"
    >
      Could not load deals: {{ query.error.value.message }}
      <v-btn size="small" variant="text" @click="query.refetch()">Retry</v-btn>
    </v-alert>
    <v-skeleton-loader
      v-else-if="query.loading.value"
      type="card, card, card"
      class="flex-grow-0 flex-shrink-0"
    />
    <template v-else>
      <CrmDealsToolbar
        v-model="selectedPipelineId"
        :pipelines="pipelines"
        :active-pipeline="activePipeline"
        :deal-count="deals.length"
        :company-count="companies.length"
        :deleting-pipeline="pipelineDeleteMutation.loading.value"
        class="flex-grow-0"
        @create-pipeline="pipelineDialog = true"
        @delete-pipeline="deletePipeline"
        @create-deal="openDeal()"
      />
      <v-alert
        v-if="!companies.length"
        type="info"
        variant="tonal"
        class="deals-alert mb-4"
      >
        Save a company from LinkedIn before creating a deal.
      </v-alert>
      <CrmDealsBoard
        v-if="activePipeline"
        class="flex-grow-1"
        :stages="activePipeline.stages"
        :deals="deals"
        :busy="busy"
        @drag-end="handleDragEnd"
        @edit-deal="openDeal"
        @delete-deal="removeDeal"
        @move-deal="moveDeal"
      />
    </template>

    <CrmDealDialog
      v-model:open="dealDialog"
      :deal="editingDeal"
      :companies="companies"
      :people="people"
      :stages="activePipeline?.stages ?? []"
      :default-stage-id="
        activePipeline?.stages.find((stage) => stage.category === 'open')?.id ?? ''
      "
      :saving="saveMutation.loading.value"
      @save="saveDeal"
    />
    <CrmPipelineDialog
      v-model:open="pipelineDialog"
      :creating="pipelineMutation.loading.value"
      @create="createPipeline"
    />
  </v-container>
</template>

<style scoped>
.deals-page {
  min-height: 0;
}

.deals-alert {
  flex: 0 0 auto;
  min-height: 52px;
}
</style>
