import { computed, ref, watch } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation } from '@vue/apollo-composable';
import { apolloClient } from '@/graphql/client';
import definitionsSource from '@/graphql/operations/crm-object-definitions.graphql?raw';
import savedViewsSource from '@/graphql/operations/crm-saved-views.graphql?raw';
import createSavedViewSource from '@/graphql/operations/create-crm-saved-view.graphql?raw';
import updateSavedViewSource from '@/graphql/operations/update-crm-saved-view.graphql?raw';
import deleteSavedViewSource from '@/graphql/operations/delete-crm-saved-view.graphql?raw';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import { useCrmCompanies } from '@/composables/crm/useCrmCompanies';
import { useCrmPeople, useCrmPeopleMutations } from '@/composables/crm/useCrmPeople';
import { useCrmPersonCompanyRelations } from '@/composables/crm/useCrmPersonCompanyRelations';
import type { CrmPerson } from '@/types/crm/data';
import { useCrmWorkspaceRoute } from '@/composables/crm/useCrmWorkspaceRoute';

interface SavedView {
  id: string;
  objectId: string;
  name: string;
  layout: string;
  filters: string | null;
  sorting: string | null;
  visibleFields: string | null;
}

const viewFields = [
  { title: 'Headline', value: 'headline' },
  { title: 'Job title', value: 'currentTitle' },
  { title: 'Company', value: 'currentCompanyName' },
  { title: 'Lifecycle', value: 'lifecycleStage' },
  { title: 'LinkedIn status', value: 'connectionStatus' },
  { title: 'Outreach status', value: 'outreachStatus' },
];

const lifecycleOptions = [
  { title: 'Lead', value: 'lead' },
  { title: 'Qualified', value: 'qualified' },
  { title: 'Customer', value: 'customer' },
];
const connectionOptions = [
  { title: 'Not connected', value: 'not_connected' },
  { title: 'Request sent', value: 'connection_requested' },
  { title: 'Connected', value: 'connected' },
];
const outreachOptions = [
  { title: 'Not contacted', value: 'not_contacted' },
  { title: 'Contacted', value: 'contacted' },
  { title: 'Replied', value: 'replied' },
];

export function useCrmPeopleList() {
  const { records: people, loading, error, refetch } = useCrmPeople();
  const { workspaceId } = useCrmWorkspaceRoute();
  const savedViews = ref<SavedView[]>([]);
  const objectId = ref('');
  const selectedViewId = ref('default');
  const filterField = ref('');
  const filterValue = ref('');
  const sortDirection = ref<'newest' | 'oldest'>('newest');
  const viewLayout = ref<'table' | 'board'>('table');
  const visibleFields = ref(viewFields.map((field) => field.value));
  const favoriteIds = ref<string[]>([]);
  const createSavedView = useMutation<
    { createCrmSavedView: SavedView },
    { objectId: string; input: Record<string, string> }
  >(gql(createSavedViewSource) as DocumentNode);
  const updateSavedView = useMutation<
    { updateCrmSavedView: SavedView },
    { viewId: string; input: Record<string, string> }
  >(gql(updateSavedViewSource) as DocumentNode);
  const deleteSavedView = useMutation<{ deleteCrmSavedView: boolean }, { viewId: string }>(
    gql(deleteSavedViewSource) as DocumentNode,
  );
  const selectedView = computed(() =>
    savedViews.value.find((view) => view.id === selectedViewId.value),
  );
  const loadViews = async (id: string) => {
    if (!id) return;
    const result = await apolloClient.query<{ crmSavedViews: SavedView[] }>({
      query: gql(savedViewsSource) as DocumentNode,
      variables: { objectId: id },
      fetchPolicy: 'network-only',
    });
    savedViews.value = result.data.crmSavedViews;
    if (!savedViews.value.some((view) => view.id === selectedViewId.value))
      selectedViewId.value = 'default';
    const favorites = await browser.storage.local.get(`crm-view-favorites:${workspaceId.value}`);
    favoriteIds.value =
      (favorites[`crm-view-favorites:${workspaceId.value}`] as string[] | undefined) ?? [];
  };
  watch(
    workspaceId,
    async (id) => {
      if (!id) return;
      try {
        const result = await apolloClient.query<{
          crmObjectDefinitions: Array<{ id: string; key: string }>;
        }>({
          query: gql(definitionsSource) as DocumentNode,
          variables: { workspaceId: id },
          fetchPolicy: 'network-only',
        });
        objectId.value =
          result.data.crmObjectDefinitions.find((definition) => definition.key === 'people')?.id ??
          '';
        await loadViews(objectId.value);
      } catch (caught) {
        console.error('Could not load saved People views.', caught);
      }
    },
    { immediate: true },
  );
  watch(
    selectedView,
    (view) => {
      filterField.value = '';
      filterValue.value = '';
      sortDirection.value = 'newest';
      viewLayout.value = 'table';
      visibleFields.value = viewFields.map((field) => field.value);
      if (!view) return;
      try {
        const filters = JSON.parse(view.filters ?? '{}') as { field?: string; value?: string };
        filterField.value = filters.field ?? '';
        filterValue.value = filters.value ?? '';
        const sorting = JSON.parse(view.sorting ?? '{}') as { direction?: 'newest' | 'oldest' };
        sortDirection.value = sorting.direction ?? 'newest';
        viewLayout.value = view.layout === 'board' ? 'board' : 'table';
        visibleFields.value = JSON.parse(view.visibleFields ?? '[]') as string[];
        if (!visibleFields.value.length)
          visibleFields.value = viewFields.map((field) => field.value);
      } catch {
        // Invalidated view settings fall back to the default People table configuration.
      }
    },
    { immediate: true },
  );
  const filteredPeople = computed(() => {
    const term = filterValue.value.trim().toLocaleLowerCase();
    return [...people.value]
      .filter((person) => {
        if (!term || !filterField.value) return true;
        const value =
          filterField.value === 'name'
            ? [person.firstName, person.lastName].filter(Boolean).join(' ')
            : String(person[filterField.value as keyof CrmPerson] ?? '');
        return value.toLocaleLowerCase().includes(term);
      })
      .sort((left, right) => {
        const direction = sortDirection.value === 'newest' ? -1 : 1;
        return (
          (new Date(left.updatedAt).getTime() - new Date(right.updatedAt).getTime()) * direction
        );
      });
  });
  const saveCurrentView = async (name?: string) => {
    const config = {
      layout: viewLayout.value,
      filters: JSON.stringify({ field: filterField.value, value: filterValue.value }),
      sorting: JSON.stringify({ field: 'updatedAt', direction: sortDirection.value }),
      visibleFields: JSON.stringify(visibleFields.value),
    };
    if (selectedView.value) {
      const result = await updateSavedView.mutate({
        viewId: selectedView.value.id,
        input: { ...config, name: name ?? selectedView.value.name },
      });
      if (result?.data?.updateCrmSavedView)
        Object.assign(selectedView.value, result.data.updateCrmSavedView);
    } else {
      const viewName = name ?? window.prompt('Name this view');
      if (!viewName?.trim() || !objectId.value) return;
      const result = await createSavedView.mutate({
        objectId: objectId.value,
        input: { ...config, name: viewName.trim() },
      });
      const created = result?.data?.createCrmSavedView;
      if (created) {
        savedViews.value.push(created);
        selectedViewId.value = created.id;
      }
    }
  };
  const removeSavedView = async () => {
    if (!selectedView.value) return;
    await deleteSavedView.mutate({ viewId: selectedView.value.id });
    savedViews.value = savedViews.value.filter((view) => view.id !== selectedViewId.value);
    selectedViewId.value = 'default';
  };
  const toggleFavorite = async () => {
    if (!selectedView.value) return;
    favoriteIds.value = favoriteIds.value.includes(selectedView.value.id)
      ? favoriteIds.value.filter((id) => id !== selectedView.value?.id)
      : [...favoriteIds.value, selectedView.value.id];
    await browser.storage.local.set({
      [`crm-view-favorites:${workspaceId.value}`]: favoriteIds.value,
    });
  };
  const companyDialogOpen = ref(false);
  const { records: companies } = useCrmCompanies(computed(() => companyDialogOpen.value));
  const { deletePerson, removingPerson, updatePersonStatus } = useCrmPeopleMutations();
  const { linkPersonToCompany, unlinkPersonFromCompany } = useCrmPersonCompanyRelations();
  const { confirmAction } = useConfirmDialog();
  const { notifyError, notifySuccess, errorText } = useSnackbar();
  const selectedPerson = ref<CrmPerson | null>(null);
  const selectedCompanyId = ref<string | null>(null);
  const roleTitle = ref('');
  const relationshipIsCurrent = ref(false);
  const availableCompanies = computed(() => {
    const linkedIds = new Set(
      selectedPerson.value?.companyRelationships.map((relationship) => relationship.companyId) ??
        [],
    );
    return companies.value.filter((company) => !linkedIds.has(company.id));
  });

  const run = async (action: () => Promise<unknown>, failure: string, success?: string) => {
    try {
      await action();
      if (success) notifySuccess(success);
    } catch (caught) {
      notifyError(errorText(caught, failure));
    }
  };
  const openCompanyDialog = (person: CrmPerson) => {
    selectedPerson.value = person;
    selectedCompanyId.value = null;
    roleTitle.value = '';
    relationshipIsCurrent.value = false;
    companyDialogOpen.value = true;
  };
  const refreshSelectedPerson = async () => {
    await refetch();
    selectedPerson.value =
      people.value.find((person) => person.id === selectedPerson.value?.id) ?? null;
  };
  const addCompanyRelationship = async () => {
    if (!selectedPerson.value || !selectedCompanyId.value) return;
    const personId = selectedPerson.value.id;
    const isPrimary = !selectedPerson.value.companyRelationships.some(
      (relationship) => relationship.isPrimary,
    );
    await run(
      async () => {
        await linkPersonToCompany({
          variables: {
            personId,
            companyId: selectedCompanyId.value!,
            roleTitle: roleTitle.value || undefined,
            isCurrent: relationshipIsCurrent.value,
            isPrimary,
          },
        });
        selectedCompanyId.value = null;
        roleTitle.value = '';
        await refreshSelectedPerson();
      },
      'Could not link company.',
      'Company linked.',
    );
  };
  const removeCompanyRelationship = async (companyId: string) => {
    if (!selectedPerson.value) return;
    const personId = selectedPerson.value.id;
    await run(
      async () => {
        await unlinkPersonFromCompany({ variables: { personId, companyId } });
        await refreshSelectedPerson();
      },
      'Could not unlink company.',
      'Company unlinked.',
    );
  };
  const setPrimaryCompany = async (companyId: string) => {
    const person = selectedPerson.value;
    const relationship = person?.companyRelationships.find((item) => item.companyId === companyId);
    if (!person || !relationship || relationship.isPrimary) return;
    await run(
      async () => {
        await linkPersonToCompany({
          variables: {
            personId: person.id,
            companyId,
            roleTitle: relationship.roleTitle ?? undefined,
            isCurrent: relationship.isCurrent,
            isPrimary: true,
          },
        });
        await refreshSelectedPerson();
      },
      'Could not set primary company.',
      'Primary company updated.',
    );
  };
  const removePerson = async (personId: string) => {
    const person = people.value.find((item) => item.id === personId);
    const personName =
      [person?.firstName, person?.lastName].filter(Boolean).join(' ') || 'This person';
    if (
      !(await confirmAction({
        title: `Remove ${personName} from your CRM?`,
        message: 'Their CRM record and linked activity will be removed.',
        confirmText: 'Remove',
      }))
    )
      return;
    await run(
      async () => {
        await deletePerson({ variables: { personId } });
        await refetch();
      },
      'Could not remove person.',
      'Person removed from CRM.',
    );
  };
  const setLifecycle = (personId: string, lifecycleStage: string) =>
    run(async () => {
      await updatePersonStatus({ variables: { personId, lifecycleStage } });
      await refetch();
    }, 'Could not update lifecycle stage.');
  const setConnection = (personId: string, connectionStatus: string) =>
    run(async () => {
      await updatePersonStatus({ variables: { personId, connectionStatus } });
      await refetch();
    }, 'Could not update connection status.');
  const setOutreach = (personId: string, outreachStatus: string) =>
    run(async () => {
      await updatePersonStatus({ variables: { personId, outreachStatus } });
      await refetch();
    }, 'Could not update outreach status.');

  return {
    people,
    savedViews,
    selectedViewId,
    selectedView,
    favoriteIds,
    filterField,
    filterValue,
    sortDirection,
    viewLayout,
    visibleFields,
    viewFields,
    filteredPeople,
    saveCurrentView,
    removeSavedView,
    toggleFavorite,
    loading,
    error,
    refetch,
    removingPerson,
    lifecycleOptions,
    connectionOptions,
    outreachOptions,
    companyDialogOpen,
    selectedPerson,
    selectedCompanyId,
    roleTitle,
    relationshipIsCurrent,
    availableCompanies,
    openCompanyDialog,
    addCompanyRelationship,
    removeCompanyRelationship,
    setPrimaryCompany,
    removePerson,
    setLifecycle,
    setConnection,
    setOutreach,
  };
}
