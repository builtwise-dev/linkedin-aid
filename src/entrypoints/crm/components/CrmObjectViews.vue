<script setup lang="ts">
import { computed, reactive, ref, useSlots, watch } from 'vue';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { DEFAULT_VIEW_ID, useCrmSavedViews } from '@/composables/crm/useCrmSavedViews';
import { useSnackbar } from '@/composables/useSnackbar';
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
import CrmViewSkeleton from './views/CrmViewSkeleton.vue';
import CrmEmojiPicker from '@/components/crm/CrmEmojiPicker.vue';

const props = withDefaults(
  defineProps<{
    objectId: string;
    objectLabel: string;
    objectIcon: string;
    /** The view the address asks for; the default view when not set. */
    viewId?: string;
    fields: CrmViewField[];
    records: CrmViewRecord[];
    nameField?: string;
    defaultVisibleFields?: string[];
    /** Layout of the default view, before any saved view is chosen. */
    defaultLayout?: 'table' | 'board';
    /** Field the default view's board groups by; the first select field when not set. */
    defaultGroupBy?: string;
    loading?: boolean;
    error?: string;
    emptyMessage?: string;
    // A prop rather than an emit so the board can await the save before settling a move.
    onUpdateRecordField?: (recordId: string, fieldKey: string, value: unknown) => unknown;
  }>(),
  {
    viewId: DEFAULT_VIEW_ID,
    nameField: 'name',
    defaultVisibleFields: () => [],
    defaultLayout: 'table',
    defaultGroupBy: '',
    loading: false,
    error: '',
    emptyMessage: 'No records yet.',
    onUpdateRecordField: undefined,
  },
);

const emit = defineEmits<{
  retry: [];
  /** The selected view changed; the page puts it in the address. */
  openView: [viewId: string, options: { replace: boolean }];
}>();

const { confirmAction } = useConfirmDialog();

const { notifyError } = useSnackbar();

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

const view = useCrmSavedViews(
  () => props.objectId,
  defaultFields,
  defaultSortField,
  () => ({
    layout: props.defaultLayout,
    groupBy: props.defaultGroupBy,
  }),
);

const {
  views,
  selectedView,
  selectedViewId,
  selectedViewName,
  selectedViewIsFavorite,
  isDirty,
  saving,
  viewsLoaded,
  layout,
  conjunction,
  filters,
  sorts,
  groupBy,
  visibleFields,
} = view;

// Address

// The address picks the view once the saved views have loaded, and again when it changes.
watch(
  [() => props.viewId, viewsLoaded],
  ([id, loaded]) => {
    if (!loaded || id === selectedViewId.value) return;

    if (id === DEFAULT_VIEW_ID || views.value.some((item) => item.id === id)) {
      view.selectView(id);
      return;
    }

    notifyError('This saved view no longer exists.');
    emit('openView', selectedViewId.value, { replace: true });
  },
  { immediate: true },
);

// Choosing, creating or deleting a view moves the address along.
watch(selectedViewId, (id) => {
  if (viewsLoaded.value && id !== props.viewId) emit('openView', id, { replace: false });
});

// Table

// The clearable search field sets this to null when cleared.
const search = ref<string | null>('');

const {
  table,
  headers,
  filteredRecords,
  fieldByKey,
  selectedRecords,
  selectedIds,
  selectIds,
  clearSelection,
} = useCrmObjectTable({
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

const slots = useSlots();

// TanStack has already filtered, sorted and ordered the rows and columns; the data
// table only draws them, so its own sorting and paging stay off.
const tableHeaders = computed(() => [
  // Pins the selection checkboxes beside the name column.
  {
    key: 'data-table-select',
    fixed: 'start' as const,
    headerProps: { class: 'column-header' },
    cellProps: { class: 'selection-cell' },
  },
  ...headers.value.map((header) => {
    const key = header.column.id;
    const isName = key === props.nameField;
    const sorted = header.column.getIsSorted();

    return {
      key,
      title: fieldByKey.value.get(key)?.label ?? nameLabel.value,
      value: (record: CrmViewRecord) => record[key],
      sortable: false,
      nowrap: true,
      fixed: isName ? ('start' as const) : undefined,
      minWidth: isName ? 240 : undefined,
      maxWidth: isName ? 320 : undefined,
      headerProps: {
        class: 'column-header',
        'aria-sort': sorted ? (sorted === 'asc' ? 'ascending' : 'descending') : undefined,
      },
      // The built-in field cell fills these cells edge to edge; a custom `cell` slot keeps the padding.
      cellProps: !isName && !slots.cell ? { class: 'field-cell' } : undefined,
    };
  }),
  ...(slots.actions
    ? [
        {
          key: 'actions',
          title: 'Actions',
          sortable: false,
          fixed: 'end' as const,
          align: 'end' as const,
          width: 1,
        },
      ]
    : []),
]);

// Selection

// Selection belongs to the table layout and the view it was made in.
watch([layout, selectedViewId], () => clearSelection());

function selectedRowProps({ item }: { item: CrmViewRecord }) {
  return selectedIds.value.includes(String(item.id)) ? { class: 'selected-row' } : {};
}

const hasQuery = computed(() => Boolean(search.value?.trim()) || filters.value.length > 0);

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

// Only once the fields have loaded: until then no object has select fields.
watch(boardFields, (fields) => {
  if (props.fields.length && !fields.length && layout.value === 'board') layout.value = 'table';
});

// View actions

// Names a new view or edits the selected one's name and emoji.
const nameDialog = reactive({
  open: false,
  mode: 'create' as 'create' | 'edit',
  value: '',
  icon: null as string | null,
  iconPickerOpen: false,
});

function openNameDialog(mode: 'create' | 'edit') {
  nameDialog.mode = mode;
  nameDialog.value = mode === 'edit' ? (selectedView.value?.name ?? '') : '';
  nameDialog.icon = mode === 'edit' ? (selectedView.value?.icon ?? null) : null;
  nameDialog.open = true;
}

function chooseDialogIcon(icon: string | null) {
  nameDialog.icon = icon;
  nameDialog.iconPickerOpen = false;
}

async function submitNameDialog() {
  const name = nameDialog.value.trim();
  if (!name) return;

  if (nameDialog.mode === 'edit') await view.editDetails(name, nameDialog.icon);
  else await view.saveAs(name, nameDialog.icon);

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
  <div class="fill-height d-flex flex-column pa-3">
    <v-card flat border rounded="lg" class="object-views-card d-flex flex-column">
      <div class="d-flex flex-wrap align-center ga-3 px-4 py-3">
        <div class="d-flex align-center ga-2 mr-2">
          <v-icon v-if="objectIcon" :icon="objectIcon" color="primary" />

          <h1 class="text-title-large font-weight-bold">{{ objectLabel }}</h1>

          <v-chip v-if="viewsLoaded && !loading && !error" size="small" variant="tonal">
            {{
              filteredRecords.length === records.length
                ? records.length
                : `${filteredRecords.length} of ${records.length}`
            }}
          </v-chip>
        </div>

        <CrmViewSelector
          v-if="viewsLoaded"
          :views="views"
          :selected-view-id="selectedViewId"
          :selected-view-name="selectedViewName"
          :selected-view-is-favorite="selectedViewIsFavorite"
          :is-dirty="isDirty"
          @select="view.selectView"
          @toggle-favorite="view.toggleFavorite"
        />

        <CrmViewSkeleton v-else-if="!error" variant="view-selector" />

        <v-spacer />

        <slot name="header-actions" />

        <template v-if="viewsLoaded && isDirty">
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

        <v-menu v-if="viewsLoaded" location="bottom end">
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
                title="Edit name and emoji"
                @click="openNameDialog('edit')"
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

      <v-card
        v-if="selectedRecords.length"
        variant="tonal"
        color="primary"
        rounded="0"
        flat
        class="selection-bar d-flex flex-wrap align-center ga-2 px-3 py-2"
      >
        <v-btn
          icon="mdi-close"
          variant="text"
          density="comfortable"
          aria-label="Clear selection"
          title="Clear selection"
          @click="clearSelection"
        />

        <span class="text-body-medium font-weight-medium" aria-live="polite">
          {{ selectedRecords.length }} selected
        </span>

        <v-spacer />

        <slot name="bulk-actions" :records="selectedRecords" :clear="clearSelection" />
      </v-card>

      <div v-else-if="viewsLoaded" class="d-flex flex-wrap align-center ga-1 px-3 py-2">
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
          density="comfortable"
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

      <CrmViewSkeleton v-else-if="!error" variant="toolbar" />

      <v-divider />

      <!--
        Vuetify alerts are `flex: 1 1` with hidden overflow: in this flex column they either
        fill the card or, without growth, collapse. `flex-0-0` keeps them at content height.
      -->
      <v-alert v-if="error" type="error" variant="tonal" class="flex-0-0 ma-4">
        {{ error }}

        <template #append>
          <v-btn size="small" variant="text" @click="emit('retry')">Retry</v-btn>
        </template>
      </v-alert>

      <!-- The layout belongs to the view, so records wait for the views as well. -->
      <CrmViewSkeleton
        v-else-if="!viewsLoaded || (loading && !records.length)"
        :variant="layout === 'board' ? 'board' : 'table'"
        :label="objectLabel.toLocaleLowerCase()"
        :columns="columns.length"
      />

      <v-data-table
        v-else-if="layout === 'table' && filteredRecords.length"
        :headers="tableHeaders"
        :items="filteredRecords"
        :model-value="selectedIds"
        item-value="id"
        show-select
        :header-props="{ class: 'bg-surface-light' }"
        :row-props="selectedRowProps"
        :items-per-page="-1"
        density="compact"
        gridlines="all"
        fixed-header
        hover
        disable-sort
        hide-default-footer
        class="records-table"
        @update:model-value="selectIds($event.map(String))"
      >
        <template v-for="header in headers" :key="header.id" #[`header.${header.column.id}`]>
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
        </template>

        <!--
          The selection checkboxes fill their whole cell, like the column menus and field
          cells: a click anywhere in it toggles the checkbox, which itself just shows state.
        -->
        <template #[`header.data-table-select`]="{ allSelected, someSelected, selectAll }">
          <div class="selection-fill selection-fill--header" @click="selectAll(!allSelected)">
            <v-checkbox-btn
              :model-value="allSelected"
              :indeterminate="someSelected && !allSelected"
              aria-label="Select all"
              density="compact"
            />
          </div>
        </template>

        <template
          #[`item.data-table-select`]="{ internalItem, index, isSelected, toggleSelect }"
        >
          <div class="selection-fill" @click="toggleSelect(internalItem, index, $event)">
            <v-checkbox-btn
              :model-value="isSelected([internalItem])"
              :aria-label="`Select ${recordName(internalItem.raw)}`"
              density="compact"
            />
          </div>
        </template>

        <template #[`header.actions`]>
          <span class="d-sr-only">Actions</span>
        </template>

        <template #[`item.${nameField}`]="{ item }">
          <slot name="record-name" :record="item" :label="recordName(item)">
            <span class="font-weight-medium">{{ recordName(item) }}</span>
          </slot>
        </template>

        <template v-for="field in columns" :key="field.key" #[`item.${field.key}`]="{ item }">
          <slot
            name="cell"
            :record="item"
            :field="field"
            :value="item[field.key]"
            :formatted="formatFieldValue(item[field.key], field)"
          >
            <CrmFieldCell
              :field="field"
              :value="item[field.key]"
              :formatted="formatFieldValue(item[field.key], field)"
              @update="onUpdateRecordField?.(String(item.id), field.key, $event)"
            />
          </slot>
        </template>

        <template #[`item.actions`]="{ item }">
          <slot name="actions" :record="item" />
        </template>
      </v-data-table>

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
      <v-card :title="nameDialog.mode === 'edit' ? 'Edit view' : 'Save as new view'">
        <v-card-text class="d-flex align-center ga-3">
          <v-menu
            v-model="nameDialog.iconPickerOpen"
            location="bottom start"
            :close-on-content-click="false"
          >
            <template #activator="{ props: menuProps }">
              <v-btn
                v-bind="menuProps"
                variant="tonal"
                size="48"
                rounded="lg"
                class="view-icon-button"
                :aria-label="nameDialog.icon ? 'Change emoji' : 'Choose an emoji'"
                :title="nameDialog.icon ? 'Change emoji' : 'Choose an emoji'"
              >
                <span v-if="nameDialog.icon" class="view-icon-button__emoji">
                  {{ nameDialog.icon }}
                </span>

                <v-icon v-else icon="mdi-emoticon-plus-outline" />
              </v-btn>
            </template>

            <CrmEmojiPicker
              :emoji="nameDialog.icon"
              clear-label="No emoji"
              @select="chooseDialogIcon"
            />
          </v-menu>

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
            {{ nameDialog.mode === 'edit' ? 'Save' : 'Save view' }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<style scoped>
.view-icon-button {
  min-width: 0;
}

.view-icon-button__emoji {
  font-size: 24px;
  line-height: 1;
}

.group-select {
  max-width: 260px;
}

.search-field {
  flex: 0 1 260px;
  min-width: 200px;
}

.selection-bar {
  min-height: 56px;
}

.object-views-card {
  flex: 1 1 auto;
  min-height: 0;
}

/* Vuetify's table is a flex column whose wrapper scrolls, keeping the fixed header in view. */
.records-table {
  flex: 1 1 auto;
  min-height: 0;
}

/*
 * Vuetify's gridlines skip the last row, expecting the table's edge to close it. The table
 * now fills the card, so short lists leave that row open above empty space.
 */
.records-table :deep(tbody > tr:last-child > td) {
  border-bottom: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
}

/* The column menu buttons and the select-all fill these cells, so they leave the padding to them. */
.records-table :deep(.column-header) {
  padding: 0 !important;
}

/*
 * The field cell control fills these cells the same way. The 1px height is the usual
 * table trick that lets the control's `height: 100%` follow the row's actual height.
 */
.records-table :deep(.field-cell),
.records-table :deep(.selection-cell) {
  height: 1px;
  padding: 0 !important;
}

/*
 * No inset of its own: the checkbox sits centered at its natural size, so the column
 * keeps Vuetify's 48px width for selection columns.
 */
.selection-fill {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: var(--v-table-row-height, 36px);
  cursor: pointer;
}

.selection-fill :deep(.v-selection-control) {
  flex: 0 0 auto;
}

.selection-fill--header {
  height: var(--v-table-header-height, 40px);
}

.selection-fill:hover {
  background: rgba(var(--v-theme-on-surface), var(--v-hover-opacity));
}

/* Pinned cells are opaque, so the tint is layered over the surface for every cell. */
.records-table :deep(.selected-row > td) {
  background:
    linear-gradient(
      rgba(var(--v-theme-primary), var(--v-activated-opacity)),
      rgba(var(--v-theme-primary), var(--v-activated-opacity))
    ),
    rgb(var(--v-theme-surface));
}

.board-area {
  flex: 1 1 auto;
  min-height: 0;
}
</style>
