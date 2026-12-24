<script setup lang="ts">
import { computed, ref } from 'vue';
import CrmBoard from '@/components/crm/board/CrmBoard.vue';
import CrmBoardCard from '@/components/crm/board/CrmBoardCard.vue';
import CrmBoardColumn from '@/components/crm/board/CrmBoardColumn.vue';
import {
  fieldOptions,
  formatFieldValue,
  relatedRecordIcon,
  relatedRecords,
  type CrmViewField,
  type CrmViewRecord,
} from '@/composables/crm/crmViewQuery';
import { getCrmFieldTypeOption } from '@/constants/crm-field-types';
import CrmRelatedRecords from './CrmRelatedRecords.vue';

// Records without a value for the grouping field land in this column.
const EMPTY_COLUMN = '__empty__';

const props = defineProps<{
  records: CrmViewRecord[];
  groupField: CrmViewField;
  cardFields: CrmViewField[];
  recordName: (record: CrmViewRecord) => string;
  updateRecordField?: (recordId: string, fieldKey: string, value: unknown) => unknown;
}>();

defineSlots<{
  title(props: { record: CrmViewRecord; label: string }): unknown;
  actions?(props: { record: CrmViewRecord }): unknown;
}>();

const locked = computed(() => props.groupField.readonly || !props.updateRecordField);

function isEmpty(value: unknown) {
  return (
    value === null ||
    value === undefined ||
    value === '' ||
    (Array.isArray(value) && value.length === 0)
  );
}

// Columns

const columns = computed(() => {
  const field = props.groupField;
  const options = fieldOptions(field);
  const known = new Set(options.map((option) => option.value));

  // Keep values that are no longer defined as options visible instead of hiding their records.
  const unknown = [
    ...new Set(
      props.records
        .map((record) => record[field.key])
        .filter((value) => !isEmpty(value))
        .map(String)
        .filter((value) => !known.has(value)),
    ),
  ];

  // A required field cannot be cleared, so its empty column only appears to keep records
  // that have no value yet visible, and never takes a drop.
  const showEmpty = !field.required || props.records.some((record) => isEmpty(record[field.key]));

  return [
    ...(showEmpty
      ? [
          {
            id: EMPTY_COLUMN,
            title: `No ${field.label.toLocaleLowerCase()}`,
            acceptsDrop: !field.required,
          },
        ]
      : []),
    ...options.map((option) => ({ id: option.value, title: option.title, acceptsDrop: true })),
    ...unknown.map((value) => ({ id: value, title: value, acceptsDrop: true })),
  ];
});

const moveTargets = computed(() => columns.value.filter((column) => column.acceptsDrop));

// Moves are shown right away and settle once the parent has saved and reloaded.
const pendingMoves = ref<Record<string, string>>({});

function columnOf(record: CrmViewRecord) {
  const id = String(record.id);
  if (id in pendingMoves.value) return pendingMoves.value[id];

  const value = record[props.groupField.key];
  return isEmpty(value) ? EMPTY_COLUMN : String(value);
}

const recordsByColumn = computed(() => {
  const groups = new Map<string, CrmViewRecord[]>(columns.value.map((column) => [column.id, []]));

  for (const record of props.records) groups.get(columnOf(record))?.push(record);

  return groups;
});

async function moveRecord(recordId: string, columnId: string) {
  const record = props.records.find((item) => String(item.id) === recordId);
  const target = columns.value.find((column) => column.id === columnId);
  if (!record || !target?.acceptsDrop || locked.value || columnOf(record) === columnId) return;

  pendingMoves.value = { ...pendingMoves.value, [recordId]: columnId };

  try {
    await props.updateRecordField?.(
      recordId,
      props.groupField.key,
      columnId === EMPTY_COLUMN ? null : columnId,
    );
  } finally {
    // A later move of the same card owns the pending state now.
    if (pendingMoves.value[recordId] === columnId) {
      const { [recordId]: _settled, ...rest } = pendingMoves.value;
      pendingMoves.value = rest;
    }
  }
}

function visibleCardFields(record: CrmViewRecord) {
  return props.cardFields.filter((field) => !isEmpty(record[field.key])).slice(0, 4);
}
</script>

<template>
  <CrmBoard @move="moveRecord">
    <CrmBoardColumn
      v-for="column in columns"
      :key="column.id"
      :column-id="column.id"
      :title="column.title"
      :count="recordsByColumn.get(column.id)?.length ?? 0"
      :disabled="locked || !column.acceptsDrop"
      :empty-text="locked || !column.acceptsDrop ? 'No records' : 'Drop a record here'"
    >
      <CrmBoardCard
        v-for="record in recordsByColumn.get(column.id)"
        :key="String(record.id)"
        :item-id="String(record.id)"
        :locked="locked"
      >
        <v-card-text class="pa-3">
          <div class="d-flex align-start justify-space-between ga-2">
            <div class="card-title">
              <slot name="title" :record="record" :label="recordName(record)" />
            </div>

            <slot name="actions" :record="record" />
          </div>

          <dl v-if="visibleCardFields(record).length" class="card-fields mt-3">
            <template v-for="field in visibleCardFields(record)" :key="field.key">
              <dt class="card-field-icon">
                <v-tooltip :text="field.label" location="start">
                  <template #activator="{ props: tooltipProps }">
                    <v-icon
                      v-bind="tooltipProps"
                      :icon="getCrmFieldTypeOption(field.type).icon"
                      size="small"
                      color="medium-emphasis"
                    />
                  </template>
                </v-tooltip>

                <span class="d-sr-only">{{ field.label }}</span>
              </dt>

              <dd
                class="text-body-medium text-truncate"
                :title="formatFieldValue(record[field.key], field)"
              >
                <CrmRelatedRecords
                  v-if="relatedRecords(record, field).length"
                  :records="relatedRecords(record, field)"
                  :icon="relatedRecordIcon(field)!"
                />

                <template v-else>{{ formatFieldValue(record[field.key], field) }}</template>
              </dd>
            </template>
          </dl>

          <v-select
            v-if="!locked"
            :model-value="columnOf(record)"
            :items="moveTargets"
            item-title="title"
            item-value="id"
            :label="`Move to ${groupField.label.toLocaleLowerCase()}`"
            density="compact"
            variant="plain"
            hide-details
            class="mt-2"
            @update:model-value="moveRecord(String(record.id), $event)"
          />
        </v-card-text>
      </CrmBoardCard>
    </CrmBoardColumn>
  </CrmBoard>
</template>

<style scoped>
.card-title {
  flex: 1 1 auto;
  min-width: 0;
}

.card-fields {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 8px;
  row-gap: 4px;
  align-items: center;
}

.card-field-icon {
  display: flex;
}

.card-fields dt,
.card-fields dd {
  margin: 0;
}

.card-fields dd {
  min-width: 0;
}
</style>
