import { computed, ref, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation } from '@vue/apollo-composable';
import { apolloClient } from '@/graphql/client';
import savedViewsSource from '@/graphql/operations/crm-saved-views.graphql?raw';
import createSavedViewSource from '@/graphql/operations/create-crm-saved-view.graphql?raw';
import updateSavedViewSource from '@/graphql/operations/update-crm-saved-view.graphql?raw';
import deleteSavedViewSource from '@/graphql/operations/delete-crm-saved-view.graphql?raw';

export interface CrmSavedView {
  id: string;
  objectId: string;
  name: string;
  layout: string;
  filters: string | null;
  sorting: string | null;
  visibleFields: string | null;
}

export interface CrmSavedViewConfig {
  layout: 'table' | 'board';
  filterField: string;
  filterValue: string;
  sortField: string;
  sortDirection: 'asc' | 'desc';
  groupBy: string;
  visibleFields: string[];
}

export function useCrmSavedViews(
  workspaceId: MaybeRefOrGetter<string>,
  objectId: MaybeRefOrGetter<string>,
  defaultFields: MaybeRefOrGetter<string[]>,
) {
  const views = ref<CrmSavedView[]>([]);
  const selectedViewId = ref('default');
  const favoriteIds = ref<string[]>([]);
  const layout = ref<'table' | 'board'>('table');
  const filterField = ref('');
  const filterValue = ref('');
  const sortField = ref('updatedAt');
  const sortDirection = ref<'asc' | 'desc'>('desc');
  const groupBy = ref('');
  const visibleFields = ref<string[]>([]);

  const createMutation = useMutation<
    { createCrmSavedView: CrmSavedView },
    { objectId: string; input: Record<string, string> }
  >(gql(createSavedViewSource) as DocumentNode);
  const updateMutation = useMutation<
    { updateCrmSavedView: CrmSavedView },
    { viewId: string; input: Record<string, string> }
  >(gql(updateSavedViewSource) as DocumentNode);
  const deleteMutation = useMutation<{ deleteCrmSavedView: boolean }, { viewId: string }>(
    gql(deleteSavedViewSource) as DocumentNode,
  );

  const selectedView = computed(() => views.value.find((view) => view.id === selectedViewId.value));

  const setDefaults = () => {
    layout.value = 'table';
    filterField.value = '';
    filterValue.value = '';
    sortField.value = 'updatedAt';
    sortDirection.value = 'desc';
    groupBy.value = '';
    visibleFields.value = [...toValue(defaultFields)];
  };

  const loadViews = async () => {
    const workspace = toValue(workspaceId);
    const object = toValue(objectId);
    if (!workspace || !object) return;
    const result = await apolloClient.query<{ crmSavedViews: CrmSavedView[] }>({
      query: gql(savedViewsSource) as DocumentNode,
      variables: { objectId: object },
      fetchPolicy: 'network-only',
    });
    views.value = result.data.crmSavedViews;
    if (!views.value.some((view) => view.id === selectedViewId.value)) {
      selectedViewId.value = 'default';
    }
    const favoriteKey = `crm-view-favorites:${workspace}`;
    const storedFavorites = await browser.storage.local.get(favoriteKey);
    favoriteIds.value = (storedFavorites[favoriteKey] as string[] | undefined) ?? [];
  };

  watch(
    () => [toValue(workspaceId), toValue(objectId)],
    async () => {
      selectedViewId.value = 'default';
      setDefaults();
      try {
        await loadViews();
      } catch (error) {
        console.error('Could not load saved CRM views.', error);
      }
    },
    { immediate: true },
  );

  watch(
    selectedView,
    (view) => {
      setDefaults();
      if (!view) return;
      try {
        const filters = JSON.parse(view.filters ?? '{}') as {
          field?: string;
          value?: string;
          groupBy?: string;
        };
        const sorting = JSON.parse(view.sorting ?? '{}') as {
          field?: string;
          direction?: 'asc' | 'desc';
        };
        layout.value = view.layout === 'board' ? 'board' : 'table';
        filterField.value = filters.field ?? '';
        filterValue.value = filters.value ?? '';
        groupBy.value = filters.groupBy ?? '';
        sortField.value = sorting.field ?? 'updatedAt';
        sortDirection.value = sorting.direction ?? 'desc';
        const parsedFields = JSON.parse(view.visibleFields ?? '[]') as string[];
        if (parsedFields.length) visibleFields.value = parsedFields;
      } catch {
        // Invalidated settings fall back to the object's default view.
      }
    },
    { immediate: true },
  );

  const save = async () => {
    const config = {
      layout: layout.value,
      filters: JSON.stringify({
        field: filterField.value,
        value: filterValue.value,
        groupBy: groupBy.value,
      }),
      sorting: JSON.stringify({ field: sortField.value, direction: sortDirection.value }),
      visibleFields: JSON.stringify(visibleFields.value),
    };
    if (selectedView.value) {
      const result = await updateMutation.mutate({
        viewId: selectedView.value.id,
        input: { ...config, name: selectedView.value.name },
      });
      if (result?.data?.updateCrmSavedView) {
        Object.assign(selectedView.value, result.data.updateCrmSavedView);
      }
      return;
    }
    const name = window.prompt('Name this view')?.trim();
    const object = toValue(objectId);
    if (!name || !object) return;
    const result = await createMutation.mutate({
      objectId: object,
      input: { ...config, name },
    });
    const created = result?.data?.createCrmSavedView;
    if (created) {
      views.value.push(created);
      selectedViewId.value = created.id;
    }
  };

  const remove = async () => {
    if (!selectedView.value) return;
    await deleteMutation.mutate({ viewId: selectedView.value.id });
    views.value = views.value.filter((view) => view.id !== selectedViewId.value);
    favoriteIds.value = favoriteIds.value.filter((id) => id !== selectedViewId.value);
    const workspace = toValue(workspaceId);
    if (workspace) {
      await browser.storage.local.set({
        [`crm-view-favorites:${workspace}`]: favoriteIds.value,
      });
    }
    selectedViewId.value = 'default';
    setDefaults();
  };

  const toggleFavorite = async () => {
    const view = selectedView.value;
    const workspace = toValue(workspaceId);
    if (!view || !workspace) return;
    favoriteIds.value = favoriteIds.value.includes(view.id)
      ? favoriteIds.value.filter((id) => id !== view.id)
      : [...favoriteIds.value, view.id];
    await browser.storage.local.set({
      [`crm-view-favorites:${workspace}`]: favoriteIds.value,
    });
  };

  return {
    views,
    selectedView,
    selectedViewId,
    favoriteIds,
    layout,
    filterField,
    filterValue,
    sortField,
    sortDirection,
    groupBy,
    visibleFields,
    save,
    remove,
    toggleFavorite,
    loadViews,
  };
}
