import { computed, ref, toValue, type MaybeRefOrGetter, type Ref } from 'vue';
import {
  columnFilteringFeature,
  columnOrderingFeature,
  columnVisibilityFeature,
  createFilteredRowModel,
  createSortedRowModel,
  functionalUpdate,
  globalFilteringFeature,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type RowSelectionState,
  type SortingState,
  type Updater,
} from '@tanstack/vue-table';
import {
  compareFieldValues,
  createRuleId,
  matchesFilterRules,
  matchesSearch,
  sortableValue,
  type CrmFilterConjunction,
  type CrmFilterRule,
  type CrmSortRule,
  type CrmViewField,
  type CrmViewRecord,
} from '@/composables/crm/crmViewQuery';

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowSelectionFeature,
  columnVisibilityFeature,
  columnOrderingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
});

type ObjectColumnDef = ColumnDef<typeof features, CrmViewRecord>;

// Filter rules can span fields and be joined by "or", which per-column filters cannot
// express, so the whole rule set is one filter on a column that is never shown.
const VIEW_FILTER_COLUMN = '__viewFilters';

interface ViewFilterValue {
  rules: CrmFilterRule[];
  conjunction: CrmFilterConjunction;
}

interface SearchValue {
  term: string;
  // Part of the value so the filtered rows update when the shown columns change.
  columns: string[];
}

export interface CrmObjectTableOptions {
  /** The name field first, then every other field a view can show. */
  fields: MaybeRefOrGetter<CrmViewField[]>;
  records: MaybeRefOrGetter<CrmViewRecord[]>;
  nameField: MaybeRefOrGetter<string>;
  /** Text shown under a record's name, which search covers along with the name. */
  recordSubtitle?: (record: CrmViewRecord) => string;
  /** Text that search covers without the view showing it, such as other names. */
  recordKeywords?: (record: CrmViewRecord) => string;
  /** A clearable search field sets this to null when cleared. */
  search: Ref<string | null>;
  filters: Ref<CrmFilterRule[]>;
  conjunction: Ref<CrmFilterConjunction>;
  sorts: Ref<CrmSortRule[]>;
  visibleFields: Ref<string[]>;
}

/** A TanStack table over an object's records, driven by the saved view's state. */
export function useCrmObjectTable(options: CrmObjectTableOptions) {
  const fieldByKey = computed(
    () => new Map(toValue(options.fields).map((field) => [field.key, field])),
  );

  const columns = computed<ObjectColumnDef[]>(() => [
    ...toValue(options.fields).map((field): ObjectColumnDef => ({
      id: field.key,
      // Values with nothing to sort by read as undefined so they sort last either way.
      accessorFn: (record) => sortableValue(record[field.key], field),
      sortFn: (left, right, columnId) =>
        compareFieldValues(left.original[columnId], right.original[columnId], field),
      sortUndefined: 'last',
      enableHiding: field.key !== toValue(options.nameField),
    })),
    {
      id: VIEW_FILTER_COLUMN,
      enableSorting: false,
      enableHiding: false,
      enableGlobalFilter: false,
      filterFn: (row, _columnId, value: ViewFilterValue) =>
        matchesFilterRules(row.original, value.rules, value.conjunction, fieldByKey.value),
    },
  ]);

  const sorting = computed<SortingState>(() =>
    options.sorts.value
      .filter((rule) => rule.field)
      .map((rule) => ({ id: rule.field, desc: rule.direction === 'desc' })),
  );

  const columnFilters = computed<ColumnFiltersState>(() =>
    options.filters.value.length
      ? [
          {
            id: VIEW_FILTER_COLUMN,
            value: {
              rules: options.filters.value,
              conjunction: options.conjunction.value,
            } satisfies ViewFilterValue,
          },
        ]
      : [],
  );

  const globalFilter = computed<SearchValue | undefined>(() => {
    const term = options.search.value?.trim() ?? '';
    if (!term) return undefined;

    return { term, columns: [toValue(options.nameField), ...options.visibleFields.value] };
  });

  const columnOrder = computed(() => [toValue(options.nameField), ...options.visibleFields.value]);

  const columnVisibility = computed<ColumnVisibilityState>(() => {
    const visible = new Set(columnOrder.value);

    return Object.fromEntries([
      ...toValue(options.fields).map((field) => [field.key, visible.has(field.key)]),
      [VIEW_FILTER_COLUMN, false],
    ]);
  });

  // Header clicks write back to the view's sort rules, keeping the ids of rules that stay.
  function setSorting(updater: Updater<SortingState>) {
    const next = functionalUpdate(updater, sorting.value);

    options.sorts.value = next.map(({ id, desc }) => ({
      id: options.sorts.value.find((rule) => rule.field === id)?.id ?? createRuleId(),
      field: id,
      direction: desc ? 'desc' : 'asc',
    }));
  }

  const rowSelection = ref<RowSelectionState>({});

  function setRowSelection(updater: Updater<RowSelectionState>) {
    rowSelection.value = functionalUpdate(updater, rowSelection.value);
  }

  const table = useTable({
    features,
    columns,
    data: computed(() => toValue(options.records)),
    getRowId: (record: CrmViewRecord) => String(record.id),
    state: computed(() => ({
      sorting: sorting.value,
      columnFilters: columnFilters.value,
      globalFilter: globalFilter.value,
      columnOrder: columnOrder.value,
      columnVisibility: columnVisibility.value,
      rowSelection: rowSelection.value,
    })),
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    globalFilterFn: (row, columnId, value: SearchValue) => {
      if (!value.columns.includes(columnId)) return false;
      if (matchesSearch(row.original[columnId], value.term)) return true;

      return (
        columnId === toValue(options.nameField) &&
        [options.recordSubtitle, options.recordKeywords].some((textOf) =>
          matchesSearch(textOf?.(row.original), value.term),
        )
      );
    },
  });

  const rows = computed(() => table.getRowModel().rows);
  const filteredRecords = computed(() => rows.value.map((row) => row.original));
  const headers = computed(() => table.getHeaderGroups()[0]?.headers ?? []);

  // Only rows the view shows count as selected, so actions never reach hidden records.
  // Hidden rows keep their selection and come back selected when the view shows them again.
  const selectedRecords = computed(() =>
    table.getFilteredSelectedRowModel().rows.map((row) => row.original),
  );

  const selectedIds = computed(() => selectedRecords.value.map((record) => String(record.id)));

  /** Sets which shown rows are selected; rows the view hides keep their selection. */
  function selectIds(ids: string[]) {
    const shown = new Set(rows.value.map((row) => row.id));

    table.setRowSelection((current) => ({
      ...Object.fromEntries(Object.entries(current).filter(([id]) => !shown.has(id))),
      ...Object.fromEntries(ids.map((id) => [id, true])),
    }));
  }

  function clearSelection() {
    table.resetRowSelection(true);
  }

  return {
    table,
    rows,
    headers,
    filteredRecords,
    fieldByKey,
    selectedRecords,
    selectedIds,
    selectIds,
    clearSelection,
  };
}
