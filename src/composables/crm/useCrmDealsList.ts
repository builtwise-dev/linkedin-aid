import { computed, ref, watch } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@vue/apollo-composable';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import { calendarDay, useCrmObjectRecords } from '@/composables/crm/useCrmObjectRecords';
import type { CrmViewField, CrmViewRecord } from '@/composables/crm/crmViewQuery';
import type {
  Deal,
  DealFormValues,
  DealPerson,
  DealPipeline,
  PipelineFormValues,
} from '@/types/crm/deals';
import dealsSource from '@/graphql/operations/crm-deals.graphql?raw';
import saveDealSource from '@/graphql/operations/save-crm-deal.graphql?raw';
import updateDealFieldSource from '@/graphql/operations/update-deal-field.graphql?raw';
import deleteDealSource from '@/graphql/operations/delete-crm-deal.graphql?raw';
import createPipelineSource from '@/graphql/operations/create-crm-pipeline.graphql?raw';
import deletePipelineSource from '@/graphql/operations/delete-crm-pipeline.graphql?raw';

interface WorkspaceData {
  salesPipelines: DealPipeline[];
  dealsList: Deal[];
  companies: { id: string; name: string }[];
  people: DealPerson[];
}

// Deals fields stored in their own column that can be edited from a view.
// Mirrors the API's column map; the stage moves the deal within its
// pipeline, and the pipeline, company and people point at other records.
const EDITABLE_KEYS = new Set([
  'name',
  'description',
  'amount',
  'stage',
  'closeDate',
  'closedAt',
  'labels',
  'probability',
  'forecastCategory',
  'lossReason',
]);

// The name and stage always hold a value, so they cannot be cleared.
const REQUIRED_KEYS = ['name', 'stage'];

const STAGE_FIELD = 'stage';

function personName(person: { firstName?: string | null; lastName?: string | null }) {
  return [person.firstName, person.lastName].filter(Boolean).join(' ') || 'Unnamed person';
}

/** Maps a deal onto the keys of the Deals object definition's standard fields. */
function toViewRecord(deal: Deal, pipeline?: DealPipeline): CrmViewRecord {
  return {
    name: deal.title,
    amount: deal.amount === null || deal.amount === undefined ? null : Number(deal.amount),
    // Stages are the deal pipeline's own, so the view picks them by ID.
    stage: deal.stageId,
    pipeline: pipeline?.name ?? null,
    company: deal.company.name,
    people: deal.people.map((entry) => personName(entry.person)),
    closeDate: calendarDay(deal.expectedCloseAt),
  };
}

export function useCrmDealsList() {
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

  const deals = computed(() =>
    (query.result.value?.dealsList ?? []).filter(
      (deal) => deal.pipelineId === selectedPipelineId.value,
    ),
  );

  watch(
    pipelines,
    (items) => {
      if (!selectedPipelineId.value && items.length)
        selectedPipelineId.value = items.find((item) => item.isDefault)?.id ?? items[0].id;
    },
    { immediate: true },
  );

  // Mutations

  const saveMutation = useMutation<
    { saveDeal: { id: string } },
    { input: Record<string, unknown> }
  >(gql(saveDealSource) as DocumentNode);

  const updateFieldMutation = useMutation<
    { updateDealField: Deal },
    { dealId: string; fieldKey: string; value: string | null }
  >(gql(updateDealFieldSource) as DocumentNode);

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

  // Object views

  /** The stage field offers the active pipeline's stages instead of fixed options. */
  function adjustField(field: CrmViewField): CrmViewField {
    if (field.key !== STAGE_FIELD) return field;

    const stages = activePipeline.value?.stages ?? [];

    return {
      ...field,
      options: JSON.stringify(stages.map((stage) => ({ label: stage.name, value: stage.id }))),
    };
  }

  /** The deal as the API will return it after a standard field changed. */
  function optimisticStandardRecord(deal: Deal, fieldKey: string, value: unknown) {
    switch (fieldKey) {
      case 'name':
        return { ...deal, title: String(value ?? '') };
      case 'amount':
        return {
          ...deal,
          amount: value === null || value === undefined || value === '' ? null : String(value),
        };
      case 'closeDate':
        return { ...deal, expectedCloseAt: value ? String(value) : null };
      case STAGE_FIELD: {
        const stage = activePipeline.value?.stages.find((item) => item.id === value);
        if (!stage) return undefined;

        return {
          ...deal,
          stageId: stage.id,
          stage: { ...deal.stage, id: stage.id, name: stage.name, category: stage.category },
        };
      }
      default:
        return undefined;
    }
  }

  const {
    objectId,
    defaultLayout,
    defaultGroupBy,
    viewFields,
    viewRecords,
    loading,
    error,
    retry,
    updateField,
  } = useCrmObjectRecords<Deal>({
    objectKey: 'deals',
    records: deals,
    recordsLoading: query.loading,
    recordsError: query.error,
    refetchRecords: () => query.refetch(),
    editableKeys: EDITABLE_KEYS,
    requiredKeys: REQUIRED_KEYS,
    toRecord: (deal) => toViewRecord(deal, activePipeline.value),
    adjustField,
    recordName: (deal) => deal.title || 'Deal',
    optimisticStandardRecord,
    saveField: (dealId, fieldKey, value, optimistic) =>
      updateFieldMutation.mutate({
        variables: { dealId, fieldKey, value },
        ...(optimistic && { optimisticResponse: { updateDealField: optimistic } }),
      }),
  });

  // Dialogs

  const dealDialog = ref(false);
  const pipelineDialog = ref(false);
  const editingDeal = ref<Deal | null>(null);

  const { notifySuccess, notifyError, errorText } = useSnackbar();
  const { confirmAction } = useConfirmDialog();

  function openDeal(dealId?: string) {
    editingDeal.value = deals.value.find((deal) => deal.id === dealId) ?? null;
    dealDialog.value = true;
  }

  async function saveDeal(values: DealFormValues) {
    if (!values.title.trim() || !values.companyId || !values.stageId || !activePipeline.value)
      return;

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
    } catch (caught) {
      notifyError(errorText(caught, 'Could not save deal.'));
    }
  }

  async function removeDeal(dealId: string) {
    const deal = deals.value.find((item) => item.id === dealId);
    if (!deal) return;

    if (
      !(await confirmAction({
        title: `Delete “${deal.title}”?`,
        message: 'This deal will be permanently deleted.',
        confirmText: 'Delete',
      }))
    )
      return;

    try {
      await deleteMutation.mutate({ variables: { dealId } });
      notifySuccess('Deal deleted.');
      await query.refetch();
    } catch (caught) {
      notifyError(errorText(caught, 'Could not delete deal.'));
    }
  }

  /** Deletes several deals after one confirmation; resolves to whether any were deleted. */
  async function removeDeals(dealIds: string[]) {
    if (!dealIds.length) return false;

    const count = dealIds.length;
    const noun = count === 1 ? 'deal' : 'deals';

    if (
      !(await confirmAction({
        title: `Delete ${count} ${noun}?`,
        message: 'These deals will be permanently deleted.',
        confirmText: 'Delete',
      }))
    )
      return false;

    const results = await Promise.allSettled(
      dealIds.map((dealId) => deleteMutation.mutate({ variables: { dealId } })),
    );
    const failed = results.filter((result) => result.status === 'rejected').length;

    await query.refetch();

    if (failed) {
      notifyError(`Could not delete ${failed} of ${count} ${noun}.`);
    } else {
      notifySuccess(`${count} ${noun} deleted.`);
    }

    return failed < count;
  }

  async function createPipeline(values: PipelineFormValues) {
    try {
      const result = await pipelineMutation.mutate({ variables: values });
      const created = result?.data?.createSalesPipeline;

      await query.refetch();
      if (created) selectedPipelineId.value = created.id;

      pipelineDialog.value = false;
      notifySuccess('Pipeline created.');
    } catch (caught) {
      notifyError(errorText(caught, 'Could not create pipeline.'));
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
    } catch (caught) {
      notifyError(errorText(caught, 'Could not delete pipeline.'));
    }
  }

  return {
    selectedPipelineId,
    pipelines,
    activePipeline,
    companies,
    people,
    deals,
    objectId,
    defaultLayout,
    defaultGroupBy,
    viewFields,
    viewRecords,
    loading,
    error,
    retry,
    updateField,
    dealDialog,
    pipelineDialog,
    editingDeal,
    savingDeal: saveMutation.loading,
    deletingDeal: deleteMutation.loading,
    creatingPipeline: pipelineMutation.loading,
    deletingPipeline: pipelineDeleteMutation.loading,
    openDeal,
    saveDeal,
    removeDeal,
    removeDeals,
    createPipeline,
    deletePipeline,
  };
}
