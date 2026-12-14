<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useCrmSavedViews } from '@/composables/crm/useCrmSavedViews';

interface CrmViewField {
  id: string;
  key: string;
  label: string;
  type: string;
  options?: string | null;
}

type CrmViewRecord = Record<string, unknown>;

const props = withDefaults(
  defineProps<{
    workspaceId: string;
    objectId: string;
    objectLabel: string;
    objectIcon: string;
    fields: CrmViewField[];
    records: CrmViewRecord[];
    defaultVisibleFields?: string[];
    boardFieldKeys?: string[];
    nameField?: string;
    loading?: boolean;
    error?: string;
    emptyMessage?: string;
  }>(),
  {
    defaultVisibleFields: () => [],
    boardFieldKeys: () => [],
    nameField: 'name',
    loading: false,
    error: '',
    emptyMessage: 'No records yet.',
  },
);

const emit = defineEmits<{
  retry: [];
  'update-record-field': [recordId: string, fieldKey: string, value: string];
}>();

const defaultFields = computed(() => {
  if (props.defaultVisibleFields.length) return props.defaultVisibleFields;
  return props.fields
    .filter((field) => !['relationship', 'image', 'multiline_text'].includes(field.type))
    .slice(0, 6)
    .map((field) => field.key);
});
const displayFields = computed(() => {
  if (!props.records.length) return props.fields;
  return props.fields.filter(
    (field) => field.key !== props.nameField && field.key in props.records[0],
  );
});
const view = useCrmSavedViews(
  () => props.workspaceId,
  () => props.objectId,
  defaultFields,
);
const draggedRecordId = ref('');
const visibleFields = computed(() =>
  displayFields.value.filter((field) => view.visibleFields.value.includes(field.key)),
);
const filterableFields = computed(() =>
  displayFields.value.filter(
    (field) => !['relationship', 'image', 'multiline_text'].includes(field.type),
  ),
);
const boardFields = computed(() =>
  displayFields.value.filter(
    (field) =>
      ['single_select', 'status'].includes(field.type) &&
      (!props.boardFieldKeys.length || props.boardFieldKeys.includes(field.key)),
  ),
);
const sortedRecords = computed(() => {
  const search = view.filterValue.value.trim().toLocaleLowerCase();
  const records = props.records.filter((record) => {
    if (!search || !view.filterField.value) return true;
    return String(record[view.filterField.value] ?? '')
      .toLocaleLowerCase()
      .includes(search);
  });

  return [...records].sort((left, right) => {
    const leftValue = left[view.sortField.value];
    const rightValue = right[view.sortField.value];
    const leftComparable = comparable(leftValue);
    const rightComparable = comparable(rightValue);
    const result =
      typeof leftComparable === 'number' && typeof rightComparable === 'number'
        ? leftComparable - rightComparable
        : String(leftComparable).localeCompare(String(rightComparable), undefined, {
            numeric: true,
          });
    return view.sortDirection.value === 'asc' ? result : -result;
  });
});
const groupingField = computed(
  () => boardFields.value.find((field) => field.key === view.groupBy.value) ?? boardFields.value[0],
);
watch(
  boardFields,
  (fields) => {
    if (!view.groupBy.value && fields[0]) view.groupBy.value = fields[0].key;
  },
  { immediate: true },
);
const boardColumns = computed(() => {
  const field = groupingField.value;
  if (!field) return [];
  if (field.options) {
    try {
      const options = JSON.parse(field.options) as Array<
        string | { label?: string; value?: string }
      >;
      if (Array.isArray(options) && options.length) {
        return options.map((option) =>
          typeof option === 'string'
            ? { title: option, value: option }
            : {
                title: option.label ?? option.value ?? '',
                value: option.value ?? option.label ?? '',
              },
        );
      }
    } catch {
      // Use values in the records when the field options are not valid JSON.
    }
  }
  return [
    ...new Set(
      sortedRecords.value.map((record) => String(record[field.key] ?? '')).filter(Boolean),
    ),
  ].map((value) => ({ title: value, value }));
});

function comparable(value: unknown): string | number {
  if (typeof value === 'number') return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'string') {
    const timestamp = Date.parse(value);
    return Number.isNaN(timestamp) ? value.toLocaleLowerCase() : timestamp;
  }
  return String(value ?? '').toLocaleLowerCase();
}

function fieldValue(record: CrmViewRecord, field: CrmViewField) {
  const value = record[field.key];
  if (Array.isArray(value)) return value.map(String).join(', ');
  if (typeof value === 'object' && value !== null) return JSON.stringify(value) ?? '—';
  return String(value ?? '—');
}

function recordName(record: CrmViewRecord) {
  return String(record[props.nameField] ?? record.id ?? 'Untitled record');
}

function dropRecord(value: string) {
  if (!draggedRecordId.value || !groupingField.value) return;
  emit('update-record-field', draggedRecordId.value, groupingField.value.key, value);
  draggedRecordId.value = '';
}
</script>

<template>
  <div class="pa-3">
    <v-card flat>
      <v-card-item class="pa-0">
        <v-toolbar
          color="surface"
          density="comfortable"
          class="px-4 border-b"
        >
          <div class="d-flex align-center">
            <v-icon v-if="objectIcon" :icon="objectIcon" size="large" color="primary" start></v-icon>
            <v-toolbar-title class="font-weight-bold">{{ objectLabel }}</v-toolbar-title>
          </div>

          <div class="view-select ga-3 ml-6">
            <v-select
              v-model="view.selectedViewId.value"
              :items="[
                { title: 'Default view', value: 'default' },
                ...view.views.value.map((savedView) => ({
                  title: `${view.favoriteIds.value.includes(savedView.id) ? '★ ' : ''}${savedView.name}`,
                  value: savedView.id,
                })),
              ]"
              label="Current view"
              density="compact"
              :glow="false"
              variant="filled"
              hide-details
            />
          </div>
        </v-toolbar>
      </v-card-item>

      <v-card-text class="d-flex flex-wrap align-center ga-3 py-4">
        <v-select
          v-model="view.filterField.value"
          :items="[
          { title: 'No filter', value: '' },
          ...filterableFields.map((field) => ({ title: field.label, value: field.key })),
        ]"
          label="Filter by"
          density="compact"
          variant="outlined"
          hide-details
          class="view-filter"
        />
        <v-text-field
          v-model="view.filterValue.value"
          label="Contains"
          density="compact"
          variant="outlined"
          hide-details
          :disabled="!view.filterField.value"
          class="view-filter"
        />
        <v-select
          v-model="view.sortField.value"
          :items="[
          { title: 'Updated at', value: 'updatedAt' },
          ...filterableFields.map((field) => ({ title: field.label, value: field.key })),
        ]"
          label="Sort by"
          density="compact"
          variant="outlined"
          hide-details
          class="view-filter"
        />
        <v-btn-toggle v-model="view.sortDirection.value" mandatory divided density="comfortable">
          <v-btn value="desc" icon="mdi-sort-descending" aria-label="Descending" />
          <v-btn value="asc" icon="mdi-sort-ascending" aria-label="Ascending" />
        </v-btn-toggle>
        <v-select
          v-if="view.layout.value === 'board' && boardFields.length"
          v-model="view.groupBy.value"
          :items="boardFields.map((field) => ({ title: field.label, value: field.key }))"
          label="Group by"
          density="compact"
          variant="outlined"
          hide-details
          class="view-filter"
        />
        <v-btn-toggle
          v-model="view.layout.value"
          mandatory
          divided
          density="comfortable"
          color="primary"
        >
          <v-btn value="table" icon="mdi-table" aria-label="Table view" />
          <v-btn
            v-if="boardFields.length"
            value="board"
            icon="mdi-view-kanban"
            aria-label="Board view"
          />
        </v-btn-toggle>
        <v-menu>
          <template #activator="{ props: menuProps }">
            <v-btn v-bind="menuProps" variant="outlined" prepend-icon="mdi-view-column">Fields</v-btn>
          </template>
          <v-list density="compact">
            <v-list-item v-for="field in filterableFields" :key="field.id" :title="field.label">
              <template #prepend>
                <v-checkbox-btn v-model="view.visibleFields.value" :value="field.key" />
              </template>
            </v-list-item>
          </v-list>
        </v-menu>
        <v-btn
          v-if="view.selectedView.value"
          :icon="
          view.favoriteIds.value.includes(view.selectedView.value.id)
            ? 'mdi-star'
            : 'mdi-star-outline'
        "
          variant="text"
          :color="
          view.favoriteIds.value.includes(view.selectedView.value.id) ? 'amber-darken-2' : undefined
        "
          aria-label="Toggle favorite view"
          @click="view.toggleFavorite"
        />
        <v-btn variant="tonal" prepend-icon="mdi-content-save" @click="view.save">
          {{ view.selectedView.value ? 'Save view' : 'Save as view' }}
        </v-btn>
        <v-btn
          v-if="view.selectedView.value"
          icon="mdi-delete-outline"
          variant="text"
          color="error"
          aria-label="Delete saved view"
          @click="view.remove"
        />
      </v-card-text>

      <v-alert v-if="error" type="error" variant="tonal" class="ma-4">
        {{ error }}
        <v-btn size="small" variant="text" @click="emit('retry')">Retry</v-btn>
      </v-alert>
      <v-skeleton-loader v-else-if="loading" type="table-row@3" />
      <v-table
        v-else-if="view.layout.value === 'table' && sortedRecords.length"
        density="comfortable"
      >
        <thead>
        <tr>
          <th>{{ displayFields.find((field) => field.key === nameField)?.label ?? 'Name' }}</th>
          <th v-for="field in visibleFields" :key="field.id">{{ field.label }}</th>
          <th v-if="$slots.actions">Actions</th>
        </tr>
        </thead>
        <tbody>
        <tr v-for="record in sortedRecords" :key="String(record.id)">
          <td>
            <slot name="record-name" :record="record" :name="recordName(record)">
              {{ recordName(record) }}
            </slot>
          </td>
          <td v-for="field in visibleFields" :key="field.id">
            <slot name="cell" :record="record" :field="field" :value="record[field.key]">
              {{ fieldValue(record, field) }}
            </slot>
          </td>
          <td v-if="$slots.actions"><slot name="actions" :record="record" /></td>
        </tr>
        </tbody>
      </v-table>
      <v-row
        v-else-if="view.layout.value === 'board' && boardColumns.length && sortedRecords.length"
        class="ma-2"
      >
        <v-col v-for="column in boardColumns" :key="column.value" cols="12" md="4">
          <v-card
            rounded="lg"
            variant="tonal"
            class="board-lane"
            @dragover.prevent
            @drop.prevent="dropRecord(column.value)"
          >
            <v-card-title class="text-subtitle-1">
              {{ column.title }}
              <v-chip size="small" class="ml-2">
                {{
                  sortedRecords.filter(
                    (record) => String(record[groupingField?.key ?? '']) === column.value,
                  ).length
                }}
              </v-chip>
            </v-card-title>
            <v-card-text class="d-flex flex-column ga-2">
              <v-card
                v-for="record in sortedRecords.filter(
                (item) => String(item[groupingField?.key ?? '']) === column.value,
              )"
                :key="String(record.id)"
                draggable="true"
                variant="flat"
                border
                @dragstart="draggedRecordId = String(record.id)"
              >
                <v-card-text class="py-3">
                  <slot name="board-card" :record="record" :name="recordName(record)">
                    <div class="font-weight-medium">{{ recordName(record) }}</div>
                    <div
                      v-for="field in visibleFields.slice(0, 3)"
                      :key="field.id"
                      class="text-caption text-medium-emphasis"
                    >
                      {{ field.label }}: {{ fieldValue(record, field) }}
                    </div>
                  </slot>
                </v-card-text>
              </v-card>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>
      <v-card-text v-else-if="!loading" class="text-medium-emphasis">
        {{ records.length ? 'No records match this view.' : emptyMessage }}
      </v-card-text>
    </v-card>
  </div>
</template>

<style scoped>
.view-select {
  flex: 1 1 320px;
  max-width: 320px;
  display: flex;
  align-items: center;
}

.view-filter {
  flex: 1 1 150px;
  max-width: 220px;
}

.board-lane {
  min-height: 320px;
}
</style>
