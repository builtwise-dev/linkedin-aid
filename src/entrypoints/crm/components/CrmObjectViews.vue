<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useCrmSavedViews } from '@/composables/crm/useCrmSavedViews';
import { getCrmFieldTypeOption } from '@/constants/crm-field-types';
import {
  createFilterRule,
  fieldKind,
  formatFieldValue,
  type CrmViewField,
  type CrmViewRecord,
} from '@/composables/crm/crmViewQuery';
import { useCrmObjectTable } from '@/composables/crm/useCrmObjectTable';
import CrmViewSelector from './views/CrmViewSelector.vue';
import CrmViewFilterMenu from './views/CrmViewFilterMenu.vue';
import CrmViewSortMenu from './views/CrmViewSortMenu.vue';
import CrmViewFieldsMenu from './views/CrmViewFieldsMenu.vue';
import CrmFieldCell from './views/CrmFieldCell.vue';
import CrmColumnMenu from './views/CrmColumnMenu.vue';
import CrmObjectBoard from './views/CrmObjectBoard.vue';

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
    // A prop rather than an emit so the board can await the save before settling a move.
    onUpdateRecordField?: (recordId: string, fieldKey: string, value: unknown) => unknown;
  }>(),
  {
    nameField: 'name',
    defaultVisibleFields: () => [],
    loading: false,
    error: '',
    emptyMessage: 'No records yet.',
    onUpdateRecordField: undefined,
  },
);

const emit = defineEmits<{
  retry: [];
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

// Table

const search = ref('');

const { table, rows, headers, filteredRecords, fieldByKey } = useCrmObjectTable({
  fields: queryFields,
  records: () => props.records,
  nameField: () => props.nameField,
  search,
  filters,
  conjunction,
  sorts,
  visibleFields,
});

const columns = computed(() =>
  visibleFields.value
    .map((key) => availableFields.value.find((field) => field.key === key))
    .filter((field): field is CrmViewField => Boolean(field)),
);

const hasQuery = computed(() => Boolean(search.value.trim()) || filters.value.length > 0);

// Column actions

const filterMenuOpen = ref(false);

function sortColumn(columnId: string, direction: 'asc' | 'desc') {
  // Keeps the view's other sort rules and adds or updates this column's.
  table.getColumn(columnId)?.toggleSorting(direction === 'desc', true);
}

function clearColumnSort(columnId: string) {
  table.getColumn(columnId)?.clearSorting();
}

function filterByColumn(columnId: string) {
  const field = fieldByKey.value.get(columnId);
  if (!field) return;

  filters.value = [...filters.value, createFilterRule(field)];
  filterMenuOpen.value = true;
}

function moveColumn(columnId: string, offset: -1 | 1) {
  const keys = [...visibleFields.value];
  const from = keys.indexOf(columnId);
  const to = from + offset;
  if (from < 0 || to < 0 || to >= keys.length) return;

  [keys[from], keys[to]] = [keys[to], keys[from]];
  visibleFields.value = keys;
}

function hideColumn(columnId: string) {
  visibleFields.value = visibleFields.value.filter((key) => key !== columnId);
}

function sortPosition(columnId: string) {
  return sorts.value.length > 1 ? (table.getColumn(columnId)?.getSortIndex() ?? -1) + 1 : 0;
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

// The grouping field is already shown by the column, so cards skip it.
const boardCardFields = computed(() =>
  columns.value.filter((field) => field.key !== groupingField.value?.key),
);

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
              filteredRecords.length === records.length
                ? records.length
                : `${filteredRecords.length} of ${records.length}`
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
          v-model:open="filterMenuOpen"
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
            :title="boardFields.length ? 'Board' : 'Add a select field to use the board'"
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

      <v-skeleton-loader v-else-if="loading && !records.length" type="table-thead, table-row@5" />

      <v-table
        v-else-if="layout === 'table' && rows.length"
        density="compact"
        fixed-header
        class="records-table"
      >
        <thead>
          <tr>
            <th
              v-for="header in headers"
              :key="header.id"
              :class="{ 'name-column': header.column.id === nameField }"
              :aria-sort="
                header.column.getIsSorted()
                  ? header.column.getIsSorted() === 'asc'
                    ? 'ascending'
                    : 'descending'
                  : undefined
              "
            >
              <CrmColumnMenu
                v-if="fieldByKey.get(header.column.id)"
                :field="fieldByKey.get(header.column.id)!"
                :sorted="header.column.getIsSorted()"
                :sort-position="sortPosition(header.column.id)"
                :show-icon="header.column.id !== nameField"
                :can-hide="header.column.id !== nameField"
                :can-move-left="visibleFields.indexOf(header.column.id) > 0"
                :can-move-right="
                  visibleFields.includes(header.column.id) &&
                  visibleFields.indexOf(header.column.id) < visibleFields.length - 1
                "
                @sort="sortColumn(header.column.id, $event)"
                @clear-sort="clearColumnSort(header.column.id)"
                @filter="filterByColumn(header.column.id)"
                @move="moveColumn(header.column.id, $event)"
                @hide="hideColumn(header.column.id)"
              />
            </th>

            <th v-if="$slots.actions" class="actions-column">
              <span class="d-sr-only">Actions</span>
            </th>
          </tr>
        </thead>

        <tbody>
          <tr v-for="row in rows" :key="row.id">
            <template v-for="cell in row.getVisibleCells()" :key="cell.id">
              <td v-if="cell.column.id === nameField" class="name-column">
                <slot name="record-name" :record="row.original" :label="recordName(row.original)">
                  <span class="font-weight-medium">{{ recordName(row.original) }}</span>
                </slot>
              </td>

              <td v-else-if="fieldByKey.get(cell.column.id)">
                <slot
                  name="cell"
                  :record="row.original"
                  :field="fieldByKey.get(cell.column.id)!"
                  :value="row.original[cell.column.id]"
                  :formatted="
                    formatFieldValue(row.original[cell.column.id], fieldByKey.get(cell.column.id)!)
                  "
                >
                  <CrmFieldCell
                    :field="fieldByKey.get(cell.column.id)!"
                    :value="row.original[cell.column.id]"
                    :formatted="
                      formatFieldValue(
                        row.original[cell.column.id],
                        fieldByKey.get(cell.column.id)!,
                      )
                    "
                    @update="onUpdateRecordField?.(row.id, cell.column.id, $event)"
                  />
                </slot>
              </td>
            </template>

            <td v-if="$slots.actions" class="actions-column">
              <slot name="actions" :record="row.original" />
            </td>
          </tr>
        </tbody>
      </v-table>

      <div
        v-else-if="layout === 'board' && groupingField && filteredRecords.length"
        class="board-area d-flex pa-3"
      >
        <CrmObjectBoard
          :records="filteredRecords"
          :group-field="groupingField"
          :card-fields="boardCardFields"
          :record-name="recordName"
          :update-record-field="onUpdateRecordField"
        >
          <template #title="{ record, label }">
            <slot name="record-name" :record="record" :label="label">
              <span class="font-weight-medium">{{ label }}</span>
            </slot>
          </template>

          <template v-if="$slots.actions" #actions="{ record }">
            <slot name="actions" :record="record" />
          </template>
        </CrmObjectBoard>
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
  --records-grid: rgba(var(--v-border-color), var(--v-border-opacity));
  --records-header: rgba(var(--v-theme-on-surface), 0.04);
  --records-hover: rgba(var(--v-theme-on-surface), var(--v-hover-opacity));

  max-height: calc(100vh - 220px);
}

.records-table :deep(table) {
  border-collapse: separate;
  border-spacing: 0;
}

/* Sticky cells need an opaque background, so tints are layered over the surface. */
.records-table th,
.records-table td {
  border-right: thin solid var(--records-grid);
  background: rgb(var(--v-theme-surface));
  white-space: nowrap;
}

.records-table th:last-child,
.records-table td:last-child {
  border-right: 0;
}

.records-table th {
  height: 40px !important;
  border-bottom: thin solid var(--records-grid) !important;
  background:
    linear-gradient(var(--records-header), var(--records-header)), rgb(var(--v-theme-surface)) !important;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.8125rem;
  font-weight: 600;
  box-shadow: none !important;
  z-index: 2 !important;
}

.records-table td {
  height: 48px !important;
}

.records-table tbody tr:hover > td {
  background:
    linear-gradient(var(--records-hover), var(--records-hover)), rgb(var(--v-theme-surface));
}

.name-column {
  position: sticky;
  left: 0;
  z-index: 1;
  min-width: 240px;
  max-width: 320px;
}

th.name-column {
  z-index: 3 !important;
}

.actions-column {
  position: sticky;
  right: 0;
  z-index: 1;
  width: 1%;
  text-align: end;
}

th.actions-column {
  z-index: 3 !important;
}

.board-area {
  height: calc(100vh - 220px);
  min-height: 360px;
}
</style>
