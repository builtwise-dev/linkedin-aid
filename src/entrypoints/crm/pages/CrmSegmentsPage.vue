<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@vue/apollo-composable';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import { useCrmCompanies } from '@/composables/crm/useCrmCompanies';
import { useCrmPeople } from '@/composables/crm/useCrmPeople';
import { useCrmSegmentDeals } from '@/composables/crm/useCrmSegmentDeals';
import { useCrmTags } from '@/composables/crm/useCrmTags';
import type { CrmSegment } from '@/types/crm/data';
import segmentListSource from '@/graphql/operations/crm-segment-list.graphql?raw';
import segmentIdsSource from '@/graphql/operations/crm-segment-record-ids.graphql?raw';
import saveSegmentSource from '@/graphql/operations/save-crm-segment.graphql?raw';
import deleteSegmentSource from '@/graphql/operations/delete-crm-segment.graphql?raw';
import { useSnackbar } from '@/composables/useSnackbar';
import { useConfirmDialog } from '@/composables/useConfirmDialog';

interface SegmentResult {
  crmSegments: CrmSegment[];
}
interface RecordIdsResult {
  crmSegmentRecordIds: string[];
}
defineProps<{ embedded?: boolean }>();
const activeSegment = ref<CrmSegment | null>(null);
const listQuery = useQuery<SegmentResult>(gql(segmentListSource) as DocumentNode, {
  fetchPolicy: 'network-only',
});
const recordIdsQuery = useQuery<RecordIdsResult, { segmentId: string }>(
  gql(segmentIdsSource) as DocumentNode,
  {
    variables: () => ({ segmentId: activeSegment.value?.id ?? '' }),
    enabled: computed(() => !!activeSegment.value),
    fetchPolicy: 'network-only',
  },
);
const saveMutation = useMutation<
  { saveCrmSegment: CrmSegment },
  {
    input: {
      id?: string;
      name: string;
      entityType: CrmSegment['entityType'];
      filterField?: string;
      filterValue?: string;
      tagId?: string;
    };
  }
>(gql(saveSegmentSource) as DocumentNode);
const { mutate: saveSegment, loading: saving } = saveMutation;
const deleteMutation = useMutation<{ deleteCrmSegment: boolean }, { segmentId: string }>(
  gql(deleteSegmentSource) as DocumentNode,
);
const { mutate: deleteSegment } = deleteMutation;
const { records: people } = useCrmPeople();
const { records: companies } = useCrmCompanies();
const { records: tags } = useCrmTags();
const { deals, pipelines } = useCrmSegmentDeals();
const { notifyError, notifySuccess, errorText } = useSnackbar();
const { confirmAction } = useConfirmDialog();

const segments = computed(() => listQuery.result.value?.crmSegments ?? []);
const resultIds = computed(() => new Set(recordIdsQuery.result.value?.crmSegmentRecordIds ?? []));
const entityTypes = [
  { title: 'People', value: 'people' },
  { title: 'Companies', value: 'companies' },
  { title: 'Deals', value: 'deals' },
];
const fieldOptions: Record<string, { title: string; value: string }[]> = {
  people: [
    { title: 'Lifecycle', value: 'lifecycleStage' },
    { title: 'Connection status', value: 'connectionStatus' },
    { title: 'Outreach status', value: 'outreachStatus' },
  ],
  companies: [
    { title: 'Lifecycle', value: 'lifecycleStage' },
    { title: 'Account classification', value: 'accountClassification' },
  ],
  deals: [{ title: 'Pipeline stage', value: 'stageId' }],
};
const choiceMap: Record<string, { title: string; value: string }[]> = {
  lifecycleStage: [
    { title: 'Lead', value: 'lead' },
    { title: 'Qualified', value: 'qualified' },
    { title: 'Customer', value: 'customer' },
    { title: 'Prospect', value: 'prospect' },
    { title: 'Former customer', value: 'former_customer' },
  ],
  connectionStatus: [
    { title: 'Not connected', value: 'not_connected' },
    { title: 'Request sent', value: 'connection_requested' },
    { title: 'Connected', value: 'connected' },
  ],
  outreachStatus: [
    { title: 'Not contacted', value: 'not_contacted' },
    { title: 'Contacted', value: 'contacted' },
    { title: 'Replied', value: 'replied' },
  ],
  accountClassification: [
    { title: 'Target', value: 'target' },
    { title: 'Active account', value: 'active_account' },
    { title: 'Partner', value: 'partner' },
  ],
};

const dialogOpen = ref(false);
const segmentToDelete = ref<CrmSegment | null>(null);
const editingId = ref<string | undefined>();
const name = ref('');
const entityType = ref<'people' | 'companies' | 'deals'>('people');
const filterField = ref('');
const filterValue = ref('');
const tagId = ref<string | null>(null);
const availableFields = computed(() => fieldOptions[entityType.value] ?? []);
const filterChoices = computed(() => {
  if (filterField.value === 'stageId')
    return pipelines.value.flatMap((pipeline) =>
      pipeline.stages.map((stage) => ({
        title: `${pipeline.name} · ${stage.name}`,
        value: stage.id,
      })),
    );
  if (filterField.value === 'lifecycleStage')
    return entityType.value === 'people'
      ? choiceMap.lifecycleStage.filter((choice) =>
          ['lead', 'qualified', 'customer'].includes(choice.value),
        )
      : choiceMap.lifecycleStage.filter((choice) =>
          ['prospect', 'customer', 'former_customer'].includes(choice.value),
        );
  return choiceMap[filterField.value] ?? [];
});

const changeEntityType = (value: 'people' | 'companies' | 'deals') => {
  entityType.value = value;
  filterField.value = fieldOptions[value]?.[0]?.value ?? '';
  filterValue.value = '';
};
const changeFilterField = (value: string | null) => {
  filterField.value = value ?? '';
  filterValue.value = '';
};
watch(
  segments,
  (items) => {
    if (!activeSegment.value || !items.some((segment) => segment.id === activeSegment.value?.id))
      activeSegment.value = items[0] ?? null;
  },
  { immediate: true },
);

const openCreate = () => {
  editingId.value = undefined;
  name.value = '';
  entityType.value = 'people';
  filterField.value = 'lifecycleStage';
  filterValue.value = '';
  tagId.value = null;
  dialogOpen.value = true;
};
const openEdit = (segment: CrmSegment) => {
  editingId.value = segment.id;
  name.value = segment.name;
  entityType.value = segment.entityType;
  filterField.value = segment.filterField ?? '';
  filterValue.value = segment.filterValue ?? '';
  tagId.value = segment.tagId ?? null;
  dialogOpen.value = true;
};
const save = async () => {
  try {
    const result = await saveSegment({
      variables: {
        input: {
          ...(editingId.value ? { id: editingId.value } : {}),
          name: name.value.trim(),
          entityType: entityType.value,
          ...(filterField.value && filterValue.value
            ? { filterField: filterField.value, filterValue: filterValue.value }
            : {}),
          ...(tagId.value ? { tagId: tagId.value } : {}),
        },
      },
    });
    await listQuery.refetch();
    const saved = result?.data?.saveCrmSegment;
    if (saved) activeSegment.value = saved;
    dialogOpen.value = false;
    notifySuccess(editingId.value ? 'Segment updated.' : 'Segment created.');
  } catch (error) {
    notifyError(errorText(error, 'Could not save segment.'));
  }
};
const confirmDelete = async (segment: CrmSegment) => {
  const confirmed = await confirmAction({
    title: 'Delete segment?',
    message: `“${segment.name}” will be deleted. CRM records and tags will not be affected.`,
    confirmText: 'Delete',
  });
  if (!confirmed) return;

  segmentToDelete.value = segment;
  await removeSegment();
};
const removeSegment = async () => {
  if (!segmentToDelete.value) return;
  try {
    await deleteSegment({ variables: { segmentId: segmentToDelete.value.id } });
    if (activeSegment.value?.id === segmentToDelete.value.id) activeSegment.value = null;
    await listQuery.refetch();
    notifySuccess('Segment deleted.');
  } catch (error) {
    notifyError(errorText(error, 'Could not delete segment.'));
  }
};

const resultRecords = computed(() => {
  const segment = activeSegment.value;
  if (!segment) return [] as { id: string; title: string; subtitle: string }[];
  if (segment.entityType === 'people')
    return people.value
      .filter((person) => resultIds.value.has(person.id))
      .map((person) => ({
        id: person.id,
        title: [person.firstName, person.lastName].filter(Boolean).join(' ') || 'Unnamed person',
        subtitle: person.headline || person.currentCompanyName || 'Person',
      }));
  if (segment.entityType === 'companies')
    return companies.value
      .filter((company) => resultIds.value.has(company.id))
      .map((company) => ({
        id: company.id,
        title: company.name,
        subtitle: [company.industry, company.location].filter(Boolean).join(' · ') || 'Company',
      }));
  return deals.value
    .filter((deal) => resultIds.value.has(deal.id))
    .map((deal) => ({
      id: deal.id,
      title: deal.title,
      subtitle: `${deal.company.name} · ${deal.stage.name}`,
    }));
});
const typeLabel = (type: string) => entityTypes.find((item) => item.value === type)?.title ?? type;
const filterSummary = (segment: CrmSegment) => {
  const fieldName = fieldOptions[segment.entityType]?.find(
    (field) => field.value === segment.filterField,
  )?.title;
  const valueName =
    segment.filterField === 'stageId'
      ? pipelines.value
          .flatMap((pipeline) => pipeline.stages)
          .find((stage) => stage.id === segment.filterValue)?.name
      : choiceMap[segment.filterField ?? '']?.find((choice) => choice.value === segment.filterValue)
          ?.title;
  const selectedTag = tags.value.find((tag) => tag.id === segment.tagId)?.name;
  return (
    [
      fieldName && valueName ? `${fieldName}: ${valueName}` : '',
      selectedTag ? `Tag: ${selectedTag}` : '',
    ]
      .filter(Boolean)
      .join(' · ') || 'All records'
  );
};
</script>

<template>
  <CrmPageHeading
    v-if="!embedded"
    eyebrow="ORGANIZE"
    title="Segments"
    description="Save live filters for people, companies, or deals."
  />
  <div class="d-flex justify-end mb-4">
    <v-btn color="primary" prepend-icon="mdi-plus" @click="openCreate">New segment</v-btn>
  </div>
  <v-alert v-if="listQuery.error.value" type="error" variant="tonal" class="mb-4">
    Could not load segments: {{ listQuery.error.value.message }}
    <v-btn size="small" variant="text" @click="listQuery.refetch()">Retry</v-btn>
  </v-alert>
  <v-row>
    <v-col cols="12" md="4">
      <v-card rounded="xl" elevation="0" border>
        <v-list v-if="segments.length" lines="two" select-strategy="single-independent">
          <v-list-item
            v-for="segment in segments"
            :key="segment.id"
            :active="activeSegment?.id === segment.id"
            @click="activeSegment = segment"
          >
            <v-list-item-title>{{ segment.name }}</v-list-item-title>
            <v-list-item-subtitle>
              {{ typeLabel(segment.entityType) }} · {{ filterSummary(segment) }}
            </v-list-item-subtitle>
            <template #append>
              <v-btn
                icon="mdi-pencil-outline"
                size="small"
                variant="text"
                aria-label="Edit segment"
                @click.stop="openEdit(segment)"
              />
              <v-btn
                icon="mdi-delete-outline"
                size="small"
                variant="text"
                aria-label="Delete segment"
                @click.stop="confirmDelete(segment)"
              />
            </template>
          </v-list-item>
        </v-list>
        <v-card-text v-else-if="listQuery.loading.value" class="text-medium-emphasis">
          Loading segments…
        </v-card-text>
        <v-card-text v-else class="text-medium-emphasis">
          No segments yet. Create one to save a useful CRM view.
        </v-card-text>
      </v-card>
    </v-col>
    <v-col cols="12" md="8">
      <v-card rounded="xl" elevation="0" border>
        <template v-if="activeSegment">
          <v-card-title class="d-flex align-center ga-2">
            {{ activeSegment.name }}
            <v-chip size="small" variant="tonal">{{ typeLabel(activeSegment.entityType) }}</v-chip>
          </v-card-title>
          <v-card-subtitle>{{ filterSummary(activeSegment) }}</v-card-subtitle>
          <v-divider class="mt-3" />
          <v-alert v-if="recordIdsQuery.error.value" type="error" variant="tonal" class="ma-4">
            Could not load segment results.
            <v-btn size="small" variant="text" @click="recordIdsQuery.refetch()">Retry</v-btn>
          </v-alert>
          <v-skeleton-loader
            v-else-if="recordIdsQuery.loading.value"
            type="list-item, list-item, list-item"
          />
          <v-list v-else-if="resultRecords.length" lines="two">
            <v-list-item
              v-for="record in resultRecords"
              :key="record.id"
              :title="record.title"
              :subtitle="record.subtitle"
            />
          </v-list>
          <v-card-text v-else class="text-medium-emphasis">
            No records match this segment yet.
          </v-card-text>
        </template>
        <v-card-text v-else class="text-medium-emphasis">
          Choose a segment to see its matching records.
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>

  <v-dialog v-model="dialogOpen" max-width="560">
    <v-card :title="editingId ? 'Edit segment' : 'Create segment'" rounded="xl">
      <v-card-text>
        <v-text-field
          v-model="name"
          label="Segment name"
          variant="outlined"
          maxlength="100"
          class="mb-2"
        />
        <v-select
          v-model="entityType"
          :items="entityTypes"
          label="Record type"
          variant="outlined"
          class="mb-2"
          @update:model-value="changeEntityType"
        />
        <div class="text-subtitle-2 mb-2">Filters are combined with AND</div>
        <v-select
          v-model="filterField"
          :items="availableFields"
          label="Status or stage (optional)"
          clearable
          variant="outlined"
          class="mb-2"
          @update:model-value="changeFilterField"
        />
        <v-select
          v-if="filterField"
          v-model="filterValue"
          :items="filterChoices"
          label="Value"
          variant="outlined"
          class="mb-2"
        />
        <v-select
          v-model="tagId"
          :items="tags"
          item-title="name"
          item-value="id"
          label="Also has tag (optional)"
          clearable
          variant="outlined"
        />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="dialogOpen = false">Cancel</v-btn>
        <v-btn
          color="primary"
          :loading="saving"
          :disabled="!name.trim() || (!!filterField && !filterValue)"
          @click="save"
        >
          Save segment
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
