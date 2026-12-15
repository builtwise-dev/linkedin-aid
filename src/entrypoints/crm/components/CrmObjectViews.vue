<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useCrmSavedViews } from '@/composables/crm/useCrmSavedViews';
import {
  fieldKind,
  fieldOptions,
  filterRecords,
  formatFieldValue,
  sortRecords,
  type CrmViewField,
  type CrmViewRecord,
} from '@/composables/crm/crmViewQuery';
import CrmViewSelector from './views/CrmViewSelector.vue';
import CrmViewFilterMenu from './views/CrmViewFilterMenu.vue';
import CrmViewSortMenu from './views/CrmViewSortMenu.vue';
import CrmViewFieldsMenu from './views/CrmViewFieldsMenu.vue';
import CrmFieldCell from './views/CrmFieldCell.vue';

const props = withDefaults(
  defineProps<{
    objectId: string;
    objectLabel: string;
    objectIcon: string;
    fields: CrmViewField[];
    records: CrmViewRecord[];
    nameField?: string;
    defaultVisibleFields?: string[];
    loading?: boolean;
    error?: string;
    emptyMessage?: string;
  }>(),
  {
    nameField: 'name',
    defaultVisibleFields: () => [],
    loading: false,
    error: '',
    emptyMessage: 'No records yet.',
  },
);

const emit = defineEmits<{
  retry: [];
  'update-record-field': [recordId: string, fieldKey: string, value: unknown];
}>();

const { confirmAction } = useConfirmDialog();

// Fields

const nameLabel = computed(
  () => props.fields.find((field) => field.key === props.nameField)?.label ?? 'Name',
);

const availableFields = computed<CrmViewField[]>(() => {
  const sample = props.records[0];

  // Offer every defined field, even ones no record has a value for yet.
  const fields = props.fields.filter((field) => field.key !== props.nameField);

  if (sample && 'updatedAt' in sample && !fields.some((field) => field.key === 'updatedAt')) {
    fields.push({
      id: 'updatedAt',
      key: 'updatedAt',
      label: 'Last updated',
      type: 'date_time',
      readonly: true,
    });
  }

  return fields;
});

const queryFields = computed<CrmViewField[]>(() => [
  { id: props.nameField, key: props.nameField, label: nameLabel.value, type: 'text' },
  ...availableFields.value,
]);

const defaultFields = computed(() => {
  const keys = availableFields.value.map((field) => field.key);
  const preferred = props.defaultVisibleFields.filter((key) => keys.includes(key));
  if (preferred.length) return preferred;

  return keys.filter((key) => key !== 'updatedAt').slice(0, 5);
});

const defaultSortField = computed(() =>
  availableFields.value.some((field) => field.key === 'updatedAt') ? 'updatedAt' : '',
);

// View state

const view = useCrmSavedViews(() => props.objectId, defaultFields, defaultSortField);

const {
  views,
  selectedView,
  selectedViewId,
  selectedViewName,
  selectedViewIsFavorite,
  isDirty,
  saving,
  layout,
  conjunction,
  filters,
  sorts,
  groupBy,
  visibleFields,
} = view;

const columns = computed(() =>
  visibleFields.value
    .map((key) => availableFields.value.find((field) => field.key === key))
    .filter((field): field is CrmViewField => Boolean(field)),
);

const search = ref('');

const visibleRecords = computed(() => {
  const term = search.value.trim().toLocaleLowerCase();

  const searched = term
    ? props.records.filter((record) =>
        [props.nameField, ...visibleFields.value].some((key) =>
          String(record[key] ?? '')
            .toLocaleLowerCase()
            .includes(term),
        ),
      )
    : props.records;

  const filtered = filterRecords(searched, filters.value, conjunction.value, queryFields.value);

  return sortRecords(filtered, sorts.value, queryFields.value);
});

const hasQuery = computed(() => Boolean(search.value.trim()) || filters.value.length > 0);

function sortDirectionFor(key: string) {
  return sorts.value.find((rule) => rule.field === key)?.direction;
}

function recordName(record: CrmViewRecord) {
  return String(record[props.nameField] ?? record.id ?? 'Untitled record');
}

function clearQuery() {
  search.value = '';
  filters.value = [];
}

// Board

const boardFields = computed(() =>
  availableFields.value.filter((field) => fieldKind(field) === 'select'),
);

const groupingField = computed(
  () => boardFields.value.find((field) => field.key === groupBy.value) ?? boardFields.value[0],
);

const boardColumns = computed(() => {
  const field = groupingField.value;
  if (!field) return [];

  const options = fieldOptions(field);
  if (options.length) return options;

  return [
    ...new Set(
      visibleRecords.value.map((record) => String(record[field.key] ?? '')).filter(Boolean),
    ),
  ].map((value) => ({ title: value, value }));
});

const draggedRecordId = ref('');

function laneRecords(value: string) {
  const key = groupingField.value?.key;
  if (!key) return [];

  return visibleRecords.value.filter((record) => String(record[key] ?? '') === value);
}

function dropRecord(value: string) {
  if (!draggedRecordId.value || !groupingField.value || groupingField.value.readonly) return;

  emit('update-record-field', draggedRecordId.value, groupingField.value.key, value);
  draggedRecordId.value = '';
}

watch(boardFields, (fields) => {
  if (!fields.length && layout.value === 'board') layout.value = 'table';
});

// View actions

const nameDialog = reactive({
  open: false,
  mode: 'create' as 'create' | 'rename',
  value: '',
});

function openNameDialog(mode: 'create' | 'rename') {
  nameDialog.mode = mode;
  nameDialog.value = mode === 'rename' ? (selectedView.value?.name ?? '') : '';
  nameDialog.open = true;
}

async function submitNameDialog() {
  const name = nameDialog.value.trim();
  if (!name) return;

  if (nameDialog.mode === 'rename') await view.rename(name);
  else await view.saveAs(name);

  nameDialog.open = false;
}

async function deleteView() {
  if (!selectedView.value) return;

  const confirmed = await confirmAction({
    title: `Delete “${selectedView.value.name}”?`,
    message: 'This removes the saved view for everyone in the workspace. Records are not affected.',
    confirmText: 'Delete view',
  });

  if (confirmed) await view.remove();
}
</script>

<template>
  <div class="pa-3">
    <v-card flat border rounded="lg">
      <div class="d-flex flex-wrap align-center ga-3 px-4 py-3">
        <div class="d-flex align-center ga-2 mr-2">
          <v-icon v-if="objectIcon" :icon="objectIcon" color="primary" />

          <h1 class="text-h6 font-weight-bold">{{ objectLabel }}</h1>

          <v-chip v-if="!loading && !error" size="small" variant="tonal">
            {{
              visibleRecords.length === records.length
                ? records.length
                : `${visibleRecords.length} of ${records.length}`
            }}
          </v-chip>
        </div>

        <CrmViewSelector
          :views="views"
          :selected-view-id="selectedViewId"
          :selected-view-name="selectedViewName"
          :selected-view-is-favorite="selectedViewIsFavorite"
          :is-dirty="isDirty"
          @select="view.selectView"
          @toggle-favorite="view.toggleFavorite"
        />

        <v-spacer />

        <template v-if="isDirty">
          <v-btn variant="text" class="text-none" :disabled="saving" @click="view.resetChanges">
            Reset
          </v-btn>

          <v-btn
            v-if="selectedView"
            color="primary"
            variant="flat"
            class="text-none"
            prepend-icon="mdi-content-save-outline"
            :loading="saving"
            @click="view.save"
          >
            Save view
          </v-btn>

          <v-btn
            v-else
            color="primary"
            variant="flat"
            class="text-none"
            prepend-icon="mdi-content-save-outline"
            :loading="saving"
            @click="openNameDialog('create')"
          >
            Save as new view
          </v-btn>
        </template>

        <v-menu location="bottom end">
          <template #activator="{ props: menuProps }">
            <v-btn
              v-bind="menuProps"
              icon="mdi-dots-vertical"
              variant="text"
              density="comfortable"
              aria-label="View options"
            />
          </template>

          <v-list density="compact">
            <v-list-item
              prepend-icon="mdi-content-save-plus-outline"
              title="Save as new view"
              @click="openNameDialog('create')"
            />

            <template v-if="selectedView">
              <v-list-item
                prepend-icon="mdi-pencil-outline"
                title="Rename view"
                @click="openNameDialog('rename')"
              />

              <v-divider class="my-1" />

              <v-list-item
                prepend-icon="mdi-delete-outline"
                title="Delete view"
                base-color="error"
                @click="deleteView"
              />
            </template>
          </v-list>
        </v-menu>
      </div>

      <v-divider />

      <div class="d-flex flex-wrap align-center ga-1 px-3 py-2">
        <CrmViewFilterMenu
          v-model:filters="filters"
          v-model:conjunction="conjunction"
          :fields="queryFields"
        />

        <CrmViewSortMenu v-model:sorts="sorts" :fields="queryFields" />

        <CrmViewFieldsMenu v-model:visible-fields="visibleFields" :fields="availableFields" />

        <v-divider vertical class="mx-2 my-1" />

        <v-btn-toggle
          v-model="layout"
          mandatory
          divided
          density="compact"
          variant="text"
          color="primary"
        >
          <v-btn value="table" icon="mdi-table" aria-label="Table layout" title="Table" />

          <v-btn
            value="board"
            icon="mdi-view-column"
            aria-label="Board layout"
            title="Board"
            :disabled="!boardFields.length"
          />
        </v-btn-toggle>

        <v-select
          v-if="layout === 'board' && boardFields.length"
          :model-value="groupingField?.key"
          :items="boardFields.map((field) => ({ title: field.label, value: field.key }))"
          prefix="Group by"
          density="compact"
          variant="outlined"
          hide-details
          class="group-select ml-2"
          @update:model-value="groupBy = String($event)"
        />

        <v-spacer />

        <v-text-field
          v-model="search"
          :placeholder="`Search ${objectLabel.toLocaleLowerCase()}`"
          prepend-inner-icon="mdi-magnify"
          density="compact"
          variant="outlined"
          hide-details
          clearable
          class="search-field"
        />
      </div>

      <v-divider />

      <v-alert v-if="error" type="error" variant="tonal" class="ma-4">
        {{ error }}

        <template #append>
          <v-btn size="small" variant="text" @click="emit('retry')">Retry</v-btn>
        </template>
      </v-alert>

      <v-skeleton-loader v-else-if="loading" type="table-thead, table-row@5" />

      <v-table
        v-else-if="layout === 'table' && visibleRecords.length"
        density="comfortable"
        hover
        fixed-header
        class="records-table"
      >
        <thead>
          <tr>
            <th class="name-column">
              {{ nameLabel }}
              <v-icon
                v-if="sortDirectionFor(nameField)"
                :icon="sortDirectionFor(nameField) === 'asc' ? 'mdi-arrow-up' : 'mdi-arrow-down'"
                size="x-small"
                class="ml-1"
              />
            </th>

            <th v-for="field in columns" :key="field.key" class="text-no-wrap">
              {{ field.label }}
              <v-icon
                v-if="sortDirectionFor(field.key)"
                :icon="sortDirectionFor(field.key) === 'asc' ? 'mdi-arrow-up' : 'mdi-arrow-down'"
                size="x-small"
                class="ml-1"
              />
            </th>

            <th v-if="$slots.actions" class="actions-column">
              <span class="d-sr-only">Actions</span>
            </th>
          </tr>
        </thead>

        <tbody>
          <tr v-for="record in visibleRecords" :key="String(record.id)">
            <td class="name-column">
              <slot name="record-name" :record="record" :name="recordName(record)">
                <span class="font-weight-medium">{{ recordName(record) }}</span>
              </slot>
            </td>

            <td v-for="field in columns" :key="field.key">
              <slot
                name="cell"
                :record="record"
                :field="field"
                :value="record[field.key]"
                :formatted="formatFieldValue(record[field.key], field)"
              >
                <CrmFieldCell
                  :field="field"
                  :value="record[field.key]"
                  :formatted="formatFieldValue(record[field.key], field)"
                  @update="emit('update-record-field', String(record.id), field.key, $event)"
                />
              </slot>
            </td>

            <td v-if="$slots.actions" class="actions-column">
              <slot name="actions" :record="record" />
            </td>
          </tr>
        </tbody>
      </v-table>

      <div
        v-else-if="layout === 'board' && boardColumns.length && visibleRecords.length"
        class="board d-flex ga-3 pa-3"
      >
        <v-card
          v-for="column in boardColumns"
          :key="column.value"
          rounded="lg"
          variant="tonal"
          class="board-lane flex-shrink-0"
          @dragover.prevent
          @drop.prevent="dropRecord(column.value)"
        >
          <v-card-title class="d-flex align-center text-subtitle-1">
            {{ column.title }}

            <v-chip size="x-small" class="ml-2">{{ laneRecords(column.value).length }}</v-chip>
          </v-card-title>

          <v-card-text class="d-flex flex-column ga-2">
            <v-card
              v-for="record in laneRecords(column.value)"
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
                    v-for="field in columns.slice(0, 3)"
                    :key="field.key"
                    class="text-caption text-medium-emphasis"
                  >
                    {{ field.label }}: {{ formatFieldValue(record[field.key], field) }}
                  </div>
                </slot>
              </v-card-text>
            </v-card>
          </v-card-text>
        </v-card>
      </div>

      <v-empty-state
        v-else
        :icon="records.length ? 'mdi-filter-remove-outline' : objectIcon"
        :title="
          records.length
            ? 'No records match this view'
            : `No ${objectLabel.toLocaleLowerCase()} yet`
        "
        :text="records.length ? 'Try changing the search or filters.' : emptyMessage"
        size="64"
      >
        <template v-if="records.length && hasQuery" #actions>
          <v-btn variant="tonal" class="text-none" @click="clearQuery">
            Clear search and filters
          </v-btn>
        </template>
      </v-empty-state>
    </v-card>

    <v-dialog v-model="nameDialog.open" max-width="420">
      <v-card :title="nameDialog.mode === 'rename' ? 'Rename view' : 'Save as new view'">
        <v-card-text>
          <v-text-field
            v-model="nameDialog.value"
            label="View name"
            variant="outlined"
            density="comfortable"
            autofocus
            hide-details
            @keydown.enter="submitNameDialog"
          />
        </v-card-text>

        <v-card-actions>
          <v-spacer />

          <v-btn variant="text" class="text-none" @click="nameDialog.open = false">Cancel</v-btn>

          <v-btn
            color="primary"
            variant="flat"
            class="text-none"
            :disabled="!nameDialog.value.trim()"
            :loading="saving"
            @click="submitNameDialog"
          >
            {{ nameDialog.mode === 'rename' ? 'Rename' : 'Save view' }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<style scoped>
.group-select {
  max-width: 260px;
}

.search-field {
  flex: 0 1 260px;
  min-width: 200px;
}

.records-table {
  max-height: calc(100vh - 220px);
}

.records-table th {
  font-weight: 600;
}

.name-column {
  min-width: 220px;
}

.actions-column {
  width: 1%;
  white-space: nowrap;
  text-align: end;
}

.board {
  overflow-x: auto;
}

.board-lane {
  width: 300px;
  min-height: 320px;
}
</style>
