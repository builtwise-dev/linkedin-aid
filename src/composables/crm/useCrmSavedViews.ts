import { computed, ref, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation } from '@vue/apollo-composable';
import { apolloClient } from '@/graphql/client';
import { useSnackbar } from '@/composables/useSnackbar';
import {
  createRuleId,
  type CrmFilterConjunction,
  type CrmFilterOperator,
  type CrmFilterRule,
  type CrmSortRule,
} from '@/composables/crm/crmViewQuery';
import savedViewsSource from '@/graphql/operations/crm-saved-views.graphql?raw';
import createSavedViewSource from '@/graphql/operations/create-crm-saved-view.graphql?raw';
import updateSavedViewSource from '@/graphql/operations/update-crm-saved-view.graphql?raw';
import deleteSavedViewSource from '@/graphql/operations/delete-crm-saved-view.graphql?raw';
import setFavoriteSource from '@/graphql/operations/set-crm-saved-view-favorite.graphql?raw';
import { DEFAULT_VIEW_ID } from '@/composables/crm/useCrmObjectViewRoute';
import { useCrmFavoritesStore } from '@/store/crm-favorites-store';

export { DEFAULT_VIEW_ID };

export interface CrmSavedView {
  id: string;
  objectId: string;
  /** Key of the object the view belongs to, such as `people`. */
  objectKey: string;
  name: string;
  /** Emoji shown with the name; the object's icon when null. */
  icon: string | null;
  layout: string;
  isFavorite: boolean;
  filters: string | null;
  sorting: string | null;
  visibleFields: string | null;
}

export interface CrmViewConfig {
  layout: 'table' | 'board';
  conjunction: CrmFilterConjunction;
  filters: CrmFilterRule[];
  sorts: CrmSortRule[];
  groupBy: string;
  visibleFields: string[];
}

interface StoredFilters {
  conjunction?: CrmFilterConjunction;
  rules?: Array<Partial<CrmFilterRule>>;
  groupBy?: string;
  // Legacy single-filter format.
  field?: string;
  value?: string;
}

interface StoredSorting {
  rules?: Array<Partial<CrmSortRule>>;
  // Legacy single-sort format.
  field?: string;
  direction?: 'asc' | 'desc';
}

function parseJson<T>(source: string | null): T | null {
  if (!source) return null;

  try {
    return JSON.parse(source) as T;
  } catch {
    return null;
  }
}

function defaultSorts(defaultSortField: string): CrmSortRule[] {
  return defaultSortField
    ? [{ id: createRuleId(), field: defaultSortField, direction: 'desc' }]
    : [];
}

function parseView(
  view: CrmSavedView,
  defaults: string[],
  defaultSortField: string,
): CrmViewConfig {
  const filters = parseJson<StoredFilters>(view.filters) ?? {};
  const sorting = parseJson<StoredSorting>(view.sorting) ?? {};
  const fields = parseJson<string[]>(view.visibleFields);

  const filterRules: CrmFilterRule[] = filters.rules
    ? filters.rules
        .filter((rule) => rule.field)
        .map((rule) => ({
          id: createRuleId(),
          field: rule.field!,
          operator: (rule.operator ?? 'contains') as CrmFilterOperator,
          value: rule.value ?? '',
        }))
    : filters.field
      ? [
          {
            id: createRuleId(),
            field: filters.field,
            operator: 'contains',
            value: filters.value ?? '',
          },
        ]
      : [];

  const sortRules: CrmSortRule[] = sorting.rules
    ? sorting.rules
        .filter((rule) => rule.field)
        .map((rule) => ({
          id: createRuleId(),
          field: rule.field!,
          direction: rule.direction === 'asc' ? 'asc' : 'desc',
        }))
    : sorting.field
      ? [{ id: createRuleId(), field: sorting.field, direction: sorting.direction ?? 'desc' }]
      : defaultSorts(defaultSortField);

  return {
    layout: view.layout === 'board' ? 'board' : 'table',
    conjunction: filters.conjunction === 'or' ? 'or' : 'and',
    filters: filterRules,
    sorts: sortRules,
    groupBy: filters.groupBy ?? '',
    visibleFields: Array.isArray(fields) && fields.length ? fields : [...defaults],
  };
}

function serializeConfig(config: CrmViewConfig) {
  return {
    layout: config.layout,
    filters: JSON.stringify({
      conjunction: config.conjunction,
      rules: config.filters.map(({ field, operator, value }) => ({ field, operator, value })),
      groupBy: config.groupBy,
    }),
    sorting: JSON.stringify({
      rules: config.sorts.map(({ field, direction }) => ({ field, direction })),
    }),
    visibleFields: JSON.stringify(config.visibleFields),
  };
}

/** How the default view (no saved view selected) lays out records. */
export interface CrmDefaultViewLayout {
  layout?: 'table' | 'board';
  /** Key of the select field the board groups by. */
  groupBy?: string;
}

export function useCrmSavedViews(
  objectId: MaybeRefOrGetter<string>,
  defaultFields: MaybeRefOrGetter<string[]>,
  defaultSortField: MaybeRefOrGetter<string>,
  defaultLayout: MaybeRefOrGetter<CrmDefaultViewLayout> = {},
) {
  const { notifyError, notifySuccess, errorText } = useSnackbar();
  const favoritesStore = useCrmFavoritesStore();

  const views = ref<CrmSavedView[]>([]);
  const selectedViewId = ref(DEFAULT_VIEW_ID);
  const loadingViews = ref(false);
  // Whether the object's saved views have been loaded once, so the view controls can show.
  const viewsLoaded = ref(false);
  const saving = ref(false);

  const layout = ref<'table' | 'board'>('table');
  const conjunction = ref<CrmFilterConjunction>('and');
  const filters = ref<CrmFilterRule[]>([]);
  const sorts = ref<CrmSortRule[]>([]);
  const groupBy = ref('');
  const visibleFields = ref<string[]>([]);

  const createMutation = useMutation<
    { createCrmSavedView: CrmSavedView },
    { objectId: string; input: Record<string, string | null> }
  >(gql(createSavedViewSource) as DocumentNode);

  const updateMutation = useMutation<
    { updateCrmSavedView: CrmSavedView },
    { viewId: string; input: Record<string, string | null> }
  >(gql(updateSavedViewSource) as DocumentNode);

  const deleteMutation = useMutation<{ deleteCrmSavedView: boolean }, { viewId: string }>(
    gql(deleteSavedViewSource) as DocumentNode,
  );

  const setFavoriteMutation = useMutation<
    { setCrmSavedViewFavorite: CrmSavedView },
    { viewId: string; isFavorite: boolean }
  >(gql(setFavoriteSource) as DocumentNode);

  const selectedView = computed(() => views.value.find((view) => view.id === selectedViewId.value));

  const selectedViewName = computed(() => selectedView.value?.name ?? 'Default view');

  const selectedViewIsFavorite = computed(() => selectedView.value?.isFavorite ?? false);

  const currentConfig = computed<CrmViewConfig>(() => ({
    layout: layout.value,
    conjunction: conjunction.value,
    filters: filters.value,
    sorts: sorts.value,
    groupBy: groupBy.value,
    visibleFields: visibleFields.value,
  }));

  const baselineConfig = computed<CrmViewConfig>(() => {
    const defaults = toValue(defaultFields);
    const sortField = toValue(defaultSortField);

    if (selectedView.value) return parseView(selectedView.value, defaults, sortField);

    const { layout: initialLayout = 'table', groupBy: initialGroupBy = '' } =
      toValue(defaultLayout);

    return {
      layout: initialLayout,
      conjunction: 'and',
      filters: [],
      sorts: defaultSorts(sortField),
      groupBy: initialGroupBy,
      visibleFields: [...defaults],
    };
  });

  const isDirty = computed(
    () =>
      JSON.stringify(serializeConfig(currentConfig.value)) !==
      JSON.stringify(serializeConfig(baselineConfig.value)),
  );

  const applyConfig = (config: CrmViewConfig) => {
    layout.value = config.layout;
    conjunction.value = config.conjunction;
    filters.value = config.filters.map((rule) => ({ ...rule }));
    sorts.value = config.sorts.map((rule) => ({ ...rule }));
    groupBy.value = config.groupBy;
    visibleFields.value = [...config.visibleFields];
  };

  const resetChanges = () => applyConfig(baselineConfig.value);

  const replaceView = (next: CrmSavedView) => {
    // Apollo results are frozen, so keep plain copies and replace them instead of mutating.
    views.value = views.value.map((view) => (view.id === next.id ? { ...next } : view));
    favoritesStore.sync(next);
  };

  const loadViews = async () => {
    const object = toValue(objectId);
    if (!object) return;

    loadingViews.value = true;

    try {
      const result = await apolloClient.query<{ crmSavedViews: CrmSavedView[] }>({
        query: gql(savedViewsSource) as DocumentNode,
        variables: { objectId: object },
        fetchPolicy: 'network-only',
      });

      // The object changed while this loaded; its own load owns the views now.
      if (toValue(objectId) !== object) return;

      views.value = (result.data?.crmSavedViews ?? []).map((view) => ({ ...view }));
      views.value.forEach((view) => favoritesStore.sync(view));

      if (selectedViewId.value !== DEFAULT_VIEW_ID && !selectedView.value) {
        selectView(DEFAULT_VIEW_ID);
      }
    } catch (error) {
      notifyError(errorText(error, 'Could not load saved views.'));
    } finally {
      loadingViews.value = false;

      // Without its saved views the object still has the default view to show.
      if (toValue(objectId) === object) viewsLoaded.value = true;
    }
  };

  const selectView = (viewId: string) => {
    selectedViewId.value = viewId;
    resetChanges();
  };

  watch(
    () => toValue(objectId),
    () => {
      views.value = [];
      viewsLoaded.value = false;
      selectView(DEFAULT_VIEW_ID);
      void loadViews();
    },
    { immediate: true },
  );

  // Field definitions and records may arrive after the view; keep untouched default columns in sync.
  watch(
    () => toValue(defaultFields),
    (next, previous) => {
      if (JSON.stringify(visibleFields.value) === JSON.stringify(previous ?? [])) {
        if (!selectedView.value || !parseJson<string[]>(selectedView.value.visibleFields)?.length) {
          visibleFields.value = [...next];
        }
      }
    },
  );

  watch(
    () => toValue(defaultSortField),
    (next, previous) => {
      if (
        !selectedView.value &&
        sorts.value.length === 1 &&
        sorts.value[0].field === previous &&
        sorts.value[0].direction === 'desc'
      ) {
        sorts.value = defaultSorts(next);
      }
    },
  );

  // Favorites can be removed, renamed and given an emoji from the navigation drawer; keep
  // this object's views in step.
  watch(
    () => favoritesStore.loaded && favoritesStore.favorites,
    (favorites) => {
      if (!favorites) return;

      const byId = new Map(favorites.map((favorite) => [favorite.id, favorite]));

      const next = views.value.map((view) => {
        const favorite = byId.get(view.id);

        if (!favorite) return view.isFavorite ? { ...view, isFavorite: false } : view;

        return view.isFavorite && view.name === favorite.name && view.icon === favorite.icon
          ? view
          : { ...view, isFavorite: true, name: favorite.name, icon: favorite.icon };
      });

      if (next.some((view, index) => view !== views.value[index])) views.value = next;
    },
  );

  const run = async <T>(action: () => Promise<T>, failure: string) => {
    saving.value = true;

    try {
      return await action();
    } catch (error) {
      notifyError(errorText(error, failure));
      return undefined;
    } finally {
      saving.value = false;
    }
  };

  const save = () =>
    run(async () => {
      const view = selectedView.value;
      if (!view) return;

      const result = await updateMutation.mutate({
        variables: {
          viewId: view.id,
          input: { ...serializeConfig(currentConfig.value), name: view.name },
        },
      });

      const updated = result?.data?.updateCrmSavedView;
      if (updated) {
        replaceView(updated);
        notifySuccess(`Saved “${updated.name}”.`);
      }
    }, 'Could not save the view.');

  const saveAs = (name: string, icon: string | null = null) =>
    run(async () => {
      const object = toValue(objectId);
      if (!object || !name.trim()) return;

      const result = await createMutation.mutate({
        variables: {
          objectId: object,
          input: { ...serializeConfig(currentConfig.value), name: name.trim(), icon },
        },
      });

      const created = result?.data?.createCrmSavedView;
      if (created) {
        views.value = [...views.value, { ...created }];
        selectedViewId.value = created.id;
        notifySuccess(`Created “${created.name}”.`);
      }

      return Boolean(created);
    }, 'Could not create the view.');

  /** Changes the selected view's name and emoji. */
  const editDetails = (name: string, icon: string | null) =>
    run(async () => {
      const view = selectedView.value;
      if (!view || !name.trim()) return;

      // Keeps the stored configuration; unsaved changes stay unsaved.
      const result = await updateMutation.mutate({
        variables: {
          viewId: view.id,
          input: {
            layout: view.layout,
            filters: view.filters ?? '{}',
            sorting: view.sorting ?? '{}',
            visibleFields: view.visibleFields ?? '[]',
            name: name.trim(),
            icon,
          },
        },
      });

      const updated = result?.data?.updateCrmSavedView;
      if (updated) replaceView(updated);

      return Boolean(updated);
    }, 'Could not update the view.');

  const remove = () =>
    run(async () => {
      const view = selectedView.value;
      if (!view) return;

      await deleteMutation.mutate({ variables: { viewId: view.id } });

      views.value = views.value.filter((item) => item.id !== view.id);
      favoritesStore.forget(view.id);
      selectView(DEFAULT_VIEW_ID);
      notifySuccess(`Deleted “${view.name}”.`);
    }, 'Could not delete the view.');

  const toggleFavorite = (viewId: string) =>
    run(async () => {
      const view = views.value.find((item) => item.id === viewId);
      if (!view) return;

      const next = !view.isFavorite;
      replaceView({ ...view, isFavorite: next });

      try {
        const result = await setFavoriteMutation.mutate({
          variables: { viewId, isFavorite: next },
        });
        const updated = result?.data?.setCrmSavedViewFavorite;
        if (updated) replaceView(updated);
      } catch (error) {
        replaceView({ ...view, isFavorite: !next });
        throw error;
      }
    }, 'Could not update the favorite view.');

  return {
    views,
    selectedView,
    selectedViewId,
    selectedViewName,
    selectedViewIsFavorite,
    loadingViews,
    viewsLoaded,
    saving,
    isDirty,
    layout,
    conjunction,
    filters,
    sorts,
    groupBy,
    visibleFields,
    selectView,
    resetChanges,
    save,
    saveAs,
    editDetails,
    remove,
    toggleFavorite,
    loadViews,
  };
}
