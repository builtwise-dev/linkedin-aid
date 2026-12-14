import { computed, ref, watch } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { apolloClient } from '@/graphql/client';
import definitionsSource from '@/graphql/operations/crm-object-definitions.graphql?raw';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import { useCrmCompanies } from '@/composables/crm/useCrmCompanies';
import { useCrmPeople, useCrmPeopleMutations } from '@/composables/crm/useCrmPeople';
import { useCrmPersonCompanyRelations } from '@/composables/crm/useCrmPersonCompanyRelations';
import type { CrmPerson } from '@/types/crm/data';
import { useCrmWorkspaceRoute } from '@/composables/crm/useCrmWorkspaceRoute';

interface CrmFieldDefinition {
  id: string;
  key: string;
  label: string;
  type: string;
  options?: string | null;
}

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
  const objectId = ref('');
  const objectFields = ref<CrmFieldDefinition[]>([]);
  watch(
    workspaceId,
    async (id) => {
      if (!id) return;
      try {
        const result = await apolloClient.query<{
          crmObjectDefinitions: Array<{
            id: string;
            key: string;
            fields: CrmFieldDefinition[];
          }>;
        }>({
          query: gql(definitionsSource) as DocumentNode,
          variables: { workspaceId: id },
          fetchPolicy: 'network-only',
        });
        const peopleDefinition = result.data?.crmObjectDefinitions.find(
          (definition) => definition.key === 'people',
        );
        objectId.value = peopleDefinition?.id ?? '';
        objectFields.value = peopleDefinition?.fields ?? [];
      } catch (caught) {
        console.error('Could not load People object fields.', caught);
      }
    },
    { immediate: true },
  );
  const viewRecords = computed(() =>
    people.value.map((person) => ({
      ...person,
      name: [person.firstName, person.lastName].filter(Boolean).join(' ') || person.linkedinUrn,
      currentCompanyName:
        person.companyRelationships.find((relationship) => relationship.isPrimary)?.company.name ||
        person.companyRelationships.map((relationship) => relationship.company.name).join(', ') ||
        person.currentCompanyName,
    })),
  );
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
    workspaceId,
    objectId,
    objectFields,
    viewRecords,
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
