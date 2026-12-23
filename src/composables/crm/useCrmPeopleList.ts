import { computed, ref } from 'vue';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import { useCrmCompanies } from '@/composables/crm/useCrmCompanies';
import { useCrmPeople, useCrmPeopleMutations } from '@/composables/crm/useCrmPeople';
import { useCrmPersonCompanyRelations } from '@/composables/crm/useCrmPersonCompanyRelations';
import { useCrmObjectRecords } from '@/composables/crm/useCrmObjectRecords';
import type { CrmPerson } from '@/types/crm/data';
import type { CrmViewRecord } from '@/composables/crm/crmViewQuery';

const SALES_NAVIGATOR_LEAD_URL = 'https://www.linkedin.com/sales/lead/';

function formatPeriod(startYear?: number | null, endYear?: number | null, isCurrent = false) {
  if (!startYear && !endYear) return isCurrent ? 'present' : '';
  return `${startYear ?? '?'}–${isCurrent ? 'present' : (endYear ?? '?')}`;
}

function formatPositions(person: CrmPerson) {
  return (person.positions ?? []).map((position) => {
    const role = [position.title, position.companyName].filter(Boolean).join(' · ');
    const period = formatPeriod(position.startYear, position.endYear, position.isCurrent);
    return period ? `${role} (${period})` : role;
  });
}

function formatEducations(person: CrmPerson) {
  return (person.educations ?? []).map((education) => {
    const study = [education.degree, ...education.fieldsOfStudy].filter(Boolean).join(', ');
    const school = [education.schoolName, study].filter(Boolean).join(' · ');
    const period = formatPeriod(education.startYear, education.endYear);
    return period ? `${school} (${period})` : school;
  });
}

/** Values of People fields the API computes from related records or leaves to the client. */
function toViewRecord(person: CrmPerson): CrmViewRecord {
  const primaryCompany = person.companyRelationships.find((relationship) => relationship.isPrimary);
  const companyNames = person.companyRelationships.map((relationship) => relationship.company.name);

  return {
    name:
      [person.firstName, person.lastName].filter(Boolean).join(' ') ||
      person.publicIdentifier ||
      'Unnamed person',
    linkedinSnProfile: person.salesNavigatorId
      ? `${SALES_NAVIGATOR_LEAD_URL}${person.salesNavigatorId}`
      : null,
    profileImage: person.profileImageUrl,
    positions: formatPositions(person),
    education: formatEducations(person),
    company: primaryCompany?.company.name ?? null,
    companies: companyNames,
    currentCompanyName:
      primaryCompany?.company.name || companyNames.join(', ') || person.currentCompanyName,
  };
}

function personName(person: CrmPerson) {
  return [person.firstName, person.lastName].filter(Boolean).join(' ') || 'Person';
}

export function useCrmPeopleList() {
  const { records: people, loading: recordsLoading, error: recordsError, refetch } = useCrmPeople();

  const { deletePerson, removingPerson, updatePersonField } = useCrmPeopleMutations();

  const {
    workspaceId,
    objectId,
    recordLabel,
    defaultLayout,
    defaultGroupBy,
    defaultVisibleFields,
    viewFields,
    viewRecords,
    loading,
    error,
    retry,
    updateField,
  } = useCrmObjectRecords<CrmPerson>({
    objectKey: 'people',
    records: people,
    recordsLoading,
    recordsError,
    refetchRecords: refetch,
    toRecord: toViewRecord,
    recordName: personName,
    saveField: (personId, fieldKey, value, optimistic) =>
      updatePersonField({
        variables: { personId, fieldKey, value },
        ...(optimistic && { optimisticResponse: { updatePersonField: optimistic } }),
      }),
  });

  const companyDialogOpen = ref(false);
  const { records: companies } = useCrmCompanies(computed(() => companyDialogOpen.value));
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
  /** Removes several people after one confirmation; resolves to whether any were removed. */
  const removePeople = async (personIds: string[]) => {
    if (!personIds.length) return false;

    const count = personIds.length;
    const noun = count === 1 ? 'person' : 'people';

    if (
      !(await confirmAction({
        title: `Remove ${count} ${noun} from your CRM?`,
        message: 'Their CRM records and linked activity will be removed.',
        confirmText: 'Remove',
      }))
    )
      return false;

    const results = await Promise.allSettled(
      personIds.map((personId) => deletePerson({ variables: { personId } })),
    );
    const failed = results.filter((result) => result.status === 'rejected').length;

    await refetch();

    if (failed) {
      notifyError(`Could not remove ${failed} of ${count} ${noun}.`);
    } else {
      notifySuccess(`${count} ${noun} removed from CRM.`);
    }

    return failed < count;
  };

  return {
    people,
    workspaceId,
    objectId,
    recordLabel,
    defaultLayout,
    defaultGroupBy,
    defaultVisibleFields,
    viewFields,
    viewRecords,
    loading,
    error,
    retry,
    removingPerson,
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
    removePeople,
    updateField,
  };
}
