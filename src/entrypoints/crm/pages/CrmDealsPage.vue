<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { DragDropProvider, type DragEndEvent } from '@dnd-kit/vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@vue/apollo-composable';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import CrmDealColumn from '@/components/crm/CrmDealColumn.vue';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import dealsSource from '@/graphql/operations/crm-deals.graphql?raw';
import saveDealSource from '@/graphql/operations/save-crm-deal.graphql?raw';
import moveDealSource from '@/graphql/operations/move-crm-deal.graphql?raw';
import deleteDealSource from '@/graphql/operations/delete-crm-deal.graphql?raw';
import createPipelineSource from '@/graphql/operations/create-crm-pipeline.graphql?raw';
import deletePipelineSource from '@/graphql/operations/delete-crm-pipeline.graphql?raw';

interface Stage {
  id: string;
  name: string;
  position: number;
  category: string;
}
interface Person {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
}
interface Pipeline {
  id: string;
  name: string;
  isDefault: boolean;
  stages: Stage[];
}
interface Deal {
  id: string;
  title: string;
  description?: string | null;
  amount?: string | null;
  currency: string;
  expectedCloseAt?: string | null;
  closedAt?: string | null;
  companyId: string;
  pipelineId: string;
  stageId: string;
  company: { id: string; name: string };
  stage: Stage;
  people: { personId: string; person: Person }[];
  updatedAt: string;
}
interface WorkspaceData {
  salesPipelines: Pipeline[];
  dealsList: Deal[];
  companies: { id: string; name: string }[];
  people: Person[];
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
  { createSalesPipeline: Pipeline },
  { name: string; stages: string[] }
>(gql(createPipelineSource) as DocumentNode);
const pipelineDeleteMutation = useMutation<
  { deleteSalesPipeline: boolean },
  { pipelineId: string }
>(gql(deletePipelineSource) as DocumentNode);
const dealDialog = ref(false);
const pipelineDialog = ref(false);
const editingDeal = ref<Deal | null>(null);
const title = ref('');
const companyId = ref('');
const stageId = ref('');
const description = ref('');
const amount = ref('');
const currency = ref('USD');
const expectedCloseAt = ref('');
const personIds = ref<string[]>([]);
const pipelineName = ref('');
const pipelineStagesText = ref(
  'New Opportunity\nQualified\nDiscovery\nProposal\nNegotiation\nWon\nLost',
);
const { notifySuccess, notifyError, errorText } = useSnackbar();
const busy = computed(
  () => saveMutation.loading.value || moveMutation.loading.value || deleteMutation.loading.value,
);

function openDeal(deal?: Deal) {
  editingDeal.value = deal ?? null;
  title.value = deal?.title ?? '';
  companyId.value = deal?.companyId ?? '';
  stageId.value =
    deal?.stageId ??
    activePipeline.value?.stages.find((stage) => stage.category === 'open')?.id ??
    '';
  description.value = deal?.description ?? '';
  amount.value = deal?.amount ?? '';
  currency.value = deal?.currency ?? 'USD';
  expectedCloseAt.value = deal?.expectedCloseAt?.slice(0, 10) ?? '';
  personIds.value = deal?.people.map((entry) => entry.personId) ?? [];
  dealDialog.value = true;
}

async function saveDeal() {
  if (!title.value.trim() || !companyId.value || !stageId.value || !activePipeline.value) return;
  const isEdit = !!editingDeal.value;
  try {
    await saveMutation.mutate({
      variables: {
        input: {
          ...(editingDeal.value ? { id: editingDeal.value.id } : {}),
          title: title.value.trim(),
          companyId: companyId.value,
          pipelineId: activePipeline.value.id,
          stageId: stageId.value,
          description: description.value || undefined,
          amount: amount.value || undefined,
          currency: currency.value.trim().toUpperCase(),
          expectedCloseAt: expectedCloseAt.value
            ? new Date(`${expectedCloseAt.value}T12:00:00.000Z`).toISOString()
            : undefined,
          personIds: personIds.value,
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

async function createPipeline() {
  const stages = pipelineStagesText.value
    .split('\n')
    .map((stage) => stage.trim())
    .filter(Boolean);
  try {
    const result = await pipelineMutation.mutate({
      variables: { name: pipelineName.value.trim(), stages },
    });
    const created = result?.data?.createSalesPipeline;
    await query.refetch();
    if (created) selectedPipelineId.value = created.id;
    pipelineDialog.value = false;
    pipelineName.value = '';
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

function personName(person: Person) {
  return [person.firstName, person.lastName].filter(Boolean).join(' ') || 'Unnamed person';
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
  <v-container fluid class="d-flex flex-column fill-height">
    <CrmPageHeading
      eyebrow="REVENUE"
      title="Deals"
      description="Track revenue opportunities by company, people involved, and pipeline stage."
      class="flex-grow-0"
    />
    <v-alert v-if="query.error.value" type="error" variant="tonal" class="mb-4">
      Could not load deals: {{ query.error.value.message }}
      <v-btn size="small" variant="text" @click="query.refetch()">Retry</v-btn>
    </v-alert>
    <v-skeleton-loader v-else-if="query.loading.value" type="card, card, card" />
    <template v-else>
      <div class="d-flex align-center ga-3 mb-5 flex-wrap">
        <v-select
          v-model="selectedPipelineId"
          :items="pipelines"
          item-title="name"
          item-value="id"
          label="Pipeline"
          density="compact"
          variant="outlined"
          hide-details
          class="pipeline-select"
        />
        <v-btn prepend-icon="mdi-plus" variant="outlined" @click="pipelineDialog = true">
          New pipeline
        </v-btn>
        <v-tooltip
          v-if="activePipeline && !activePipeline.isDefault"
          text="Move or delete all deals in this pipeline to enable deletion."
          :disabled="deals.length === 0"
        >
          <template #activator="{ props }">
            <span v-bind="props" class="d-inline-flex">
              <v-btn
                prepend-icon="mdi-delete-outline"
                variant="text"
                color="error"
                :disabled="deals.length > 0"
                :loading="pipelineDeleteMutation.loading.value"
                @click="deletePipeline"
              >
                Delete pipeline
              </v-btn>
            </span>
          </template>
        </v-tooltip>
        <v-spacer />
        <v-btn
          color="primary"
          prepend-icon="mdi-plus"
          :disabled="!activePipeline || !companies.length"
          @click="openDeal()"
        >
          New deal
        </v-btn>
      </div>
      <v-alert v-if="!companies.length" type="info" variant="tonal" class="mb-4">
        Save a company from LinkedIn before creating a deal.
      </v-alert>
      <DragDropProvider v-if="activePipeline" @drag-end="handleDragEnd">
        <div class="deal-board">
          <CrmDealColumn
            v-for="stage in activePipeline.stages"
            :key="stage.id"
            :stage="stage"
            :deals="deals.filter((deal) => deal.stageId === stage.id)"
            :stages="activePipeline.stages"
            :disabled="busy"
            @edit="openDeal"
            @delete="removeDeal"
            @move="moveDeal"
          />
        </div>
      </DragDropProvider>
    </template>

    <v-dialog v-model="dealDialog" max-width="680">
      <v-card :title="editingDeal ? 'Edit deal' : 'New deal'">
        <v-card-text>
          <v-text-field v-model="title" label="Deal name" variant="outlined" class="mb-2" />
          <v-select
            v-model="companyId"
            :items="companies"
            item-title="name"
            item-value="id"
            label="Company"
            variant="outlined"
            class="mb-2"
          />
          <v-select
            v-model="personIds"
            :items="people"
            :item-title="personName"
            item-value="id"
            label="People involved"
            multiple
            chips
            closable-chips
            variant="outlined"
            class="mb-2"
          />
          <v-select
            v-model="stageId"
            :items="activePipeline?.stages"
            item-title="name"
            item-value="id"
            label="Pipeline stage"
            variant="outlined"
            class="mb-2"
          />
          <div class="d-flex ga-3">
            <v-text-field
              v-model="amount"
              label="Amount"
              type="number"
              min="0"
              step="0.01"
              variant="outlined"
            />
            <v-text-field v-model="currency" label="Currency" maxlength="3" variant="outlined" />
            <v-text-field
              v-model="expectedCloseAt"
              label="Expected close"
              type="date"
              variant="outlined"
            />
          </div>
          <v-textarea v-model="description" label="Notes" rows="3" variant="outlined" />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="dealDialog = false">Cancel</v-btn>
          <v-btn
            color="primary"
            :loading="saveMutation.loading.value"
            :disabled="!title.trim() || !companyId || !stageId"
            @click="saveDeal"
          >
            Save deal
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="pipelineDialog" max-width="560">
      <v-card title="Create pipeline">
        <v-card-text>
          <v-text-field
            v-model="pipelineName"
            label="Pipeline name"
            variant="outlined"
            class="mb-2"
          />
          <v-textarea
            v-model="pipelineStagesText"
            label="Stages, one per line"
            rows="8"
            hint="Include stages named Won and Lost for terminal outcomes."
            persistent-hint
            variant="outlined"
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="pipelineDialog = false">Cancel</v-btn>
          <v-btn
            color="primary"
            :loading="pipelineMutation.loading.value"
            :disabled="!pipelineName.trim()"
            @click="createPipeline"
          >
            Create pipeline
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>

<style scoped>
.pipeline-select {
  max-width: 280px;
}
.deal-board {
  display: grid;
  grid-auto-columns: minmax(255px, 1fr);
  grid-auto-flow: column;
  gap: 14px;
  overflow-x: auto;
  align-items: start;
  padding-bottom: 12px;
  flex-grow: 1;
}
</style>
