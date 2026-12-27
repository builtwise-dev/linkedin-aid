import { computed, ref } from 'vue';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import { useCrmCompanies } from '@/composables/crm/useCrmCompanies';
import { useCrmPeople, useCrmPeopleMutations } from '@/composables/crm/useCrmPeople';
import { useCrmPersonCompanyRelations } from '@/composables/crm/useCrmPersonCompanyRelations';
import { useCrmObjectRecords } from '@/composables/crm/useCrmObjectRecords';
import {
  companyGroups,
  currentCompanies,
  outdatedPrimaryCompany,
  primaryCompany,
} from '@/helpers/crm-company-relationship-helper';
import {
  formatSkillEndorsements,
  formatVolunteerExperience,
} from '@/helpers/person-details-helper';
import type { CrmPerson, CrmPersonCompanyRelationship } from '@/types/crm/data';
import {
  FORMATTED_VALUES,
  RELATED_RECORDS,
  type CrmViewField,
  type CrmViewRecord,
} from '@/composables/crm/crmViewQuery';

const SALES_NAVIGATOR_LEAD_URL = 'https://www.linkedin.com/sales/lead/';

function formatPeriod(startYear?: number | null, endYear?: number | null, isCurrent = false) {
  if (!startYear && !endYear) return isCurrent ? 'present' : '';
  return `${startYear ?? '?'}–${isCurrent ? 'present' : (endYear ?? '?')}`;
}

function formatPositions(person: CrmPerson) {
  const companyNames = new Map(
    person.companyRelationships.map(({ companyId, company }) => [companyId, company.name]),
  );

  return (person.positions ?? []).map((position) => {
    // The record's name, which members can change, over the one LinkedIn shows.
    const companyName = companyNames.get(position.companyId ?? '') ?? position.companyName;
    const role = [position.title, companyName].filter(Boolean).join(' · ');
    const period = formatPeriod(position.startYear, position.endYear, position.isCurrent);
    return period ? `${role} (${period})` : role;
  });
}

/** The jobs with their descriptions, each job in a paragraph of its own. */
function describePositions(person: CrmPerson, texts: string[]) {
  return texts
    .map((text, index) =>
      [text, person.positions?.[index]?.description?.trim()].filter(Boolean).join('\n'),
    )
    .join('\n\n');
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
  const relationships = person.companyRelationships;
  const primary = primaryCompany(relationships);
  const current = currentCompanies(relationships);
  const positions = formatPositions(person);
  const companyName = (relationship: CrmPersonCompanyRelationship) => relationship.company.name;
  const related = ({ company }: CrmPersonCompanyRelationship) => ({
    name: company.name,
    image: company.logoUrl,
  });

  return {
    name:
      [person.firstName, person.lastName].filter(Boolean).join(' ') ||
      person.publicIdentifier ||
      'Unnamed person',
    linkedinSnProfile: person.salesNavigatorId
      ? `${SALES_NAVIGATOR_LEAD_URL}${person.salesNavigatorId}`
      : null,
    profileImage: person.profileImageUrl,
    positions,
    education: formatEducations(person),
    skillEndorsements: formatSkillEndorsements(person.skillEndorsements),
    volunteerExperience: formatVolunteerExperience(person.volunteerExperience),
    degree: person.connectionDegree ?? null,
    [FORMATTED_VALUES]: {
      positions: describePositions(person, positions),
    },
    company: primary?.company.name ?? null,
    companies: relationships.map(companyName),
    currentCompanies: current.map(companyName),
    outdatedPrimaryCompany: outdatedPrimaryCompany(relationships)?.company.name ?? null,
    companyToCheck:
      person.positions?.find((position) => position.needsCompanyCheck)?.companyName ?? null,
    [RELATED_RECORDS]: {
      company: primary ? [related(primary)] : [],
      companies: relationships.map(related),
      currentCompanies: current.map(related),
    },
  };
}

function personName(person: CrmPerson) {
  return [person.firstName, person.lastName].filter(Boolean).join(' ') || 'Person';
}

export function useCrmPeopleList() {
  const { records: people, loading: recordsLoading, error: recordsError, refetch } = useCrmPeople();

  const { deletePerson, removingPerson, updatePersonField, resetPersonField } =
    useCrmPeopleMutations();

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
    resetField,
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
    resetField: async (personId, fieldKey) =>
      (await resetPersonField({ variables: { personId, fieldKey } }))?.data?.resetPersonField,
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

  const relationshipGroups = computed(() =>
    companyGroups(selectedPerson.value?.companyRelationships ?? []),
  );

  const outdatedPrimary = computed(() =>
    outdatedPrimaryCompany(selectedPerson.value?.companyRelationships ?? []),
  );

  /** Companies of LinkedIn positions stay linked for as long as the position is saved. */
  const canUnlink = (companyId: string) =>
    !selectedPerson.value?.positions?.some((position) => position.companyId === companyId);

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
    await run(
      async () => {
        await linkPersonToCompany({
          variables: {
            personId,
            companyId: selectedCompanyId.value!,
            roleTitle: roleTitle.value || undefined,
            isCurrent: relationshipIsCurrent.value,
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
  const setPrimaryCompany = async (personId: string, companyId: string) => {
    const person = people.value.find((item) => item.id === personId);
    const relationship = person?.companyRelationships.find((item) => item.companyId === companyId);
    if (!person || !relationship || relationship.isPrimary) return;
    await run(
      async () => {
        await linkPersonToCompany({
          variables: {
            personId,
            companyId,
            isPrimary: true,
          },
        });
        await refreshSelectedPerson();
      },
      'Could not set primary company.',
      'Primary company updated.',
    );
  };
  /**
   * The primary company as a select of the person's own companies. The API
   * lists the field as read-only, since it is a link rather than a value.
   * Resolves to `null` for a person without companies.
   */
  const primaryCompanySelect = (personId: string, field: CrmViewField) => {
    const relationships =
      people.value.find((person) => person.id === personId)?.companyRelationships ?? [];
    if (!relationships.length) return null;

    const choices = companyGroups(relationships).flatMap((group) =>
      group.relationships.map(({ companyId, company }) => ({
        label: company.name,
        value: companyId,
        group: group.title,
        image: company.logoUrl,
      })),
    );

    return {
      value: primaryCompany(relationships)?.companyId ?? null,
      field: {
        ...field,
        type: 'single_select',
        options: JSON.stringify(choices),
        readonly: false,
        required: true,
      } satisfies CrmViewField,
    };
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
    relationshipGroups,
    outdatedPrimary,
    canUnlink,
    availableCompanies,
    openCompanyDialog,
    addCompanyRelationship,
    removeCompanyRelationship,
    setPrimaryCompany,
    primaryCompanySelect,
    removePerson,
    removePeople,
    updateField,
    resetField,
  };
}
