import { computed, ref } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useQuery } from '@vue/apollo-composable';
import definitionsSource from '@/graphql/operations/crm-object-definitions.graphql?raw';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import { useCrmCompanies } from '@/composables/crm/useCrmCompanies';
import { useCrmPeople, useCrmPeopleMutations } from '@/composables/crm/useCrmPeople';
import { useCrmPersonCompanyRelations } from '@/composables/crm/useCrmPersonCompanyRelations';
import { useCrmTagGroups, useCrmTags } from '@/composables/crm/useCrmTags';
import type { CrmFieldValue, CrmPerson, CrmTag, CrmTagGroup } from '@/types/crm/data';
import {
  fieldKind,
  formatFieldValue,
  type CrmViewField,
  type CrmViewRecord,
} from '@/composables/crm/crmViewQuery';
import { useCrmWorkspaceRoute } from '@/composables/crm/useCrmWorkspaceRoute';

interface CrmFieldDefinition {
  id: string;
  key: string;
  label: string;
  type: string;
  kind?: string | null;
  required?: boolean | null;
  options?: string | null;
  tagGroupId?: string | null;
}

interface CrmObjectDefinitionsResult {
  crmObjectDefinitions: Array<{
    id: string;
    key: string;
    fields: CrmFieldDefinition[];
  }>;
}

const definitionsDocument = gql(definitionsSource) as DocumentNode;

// Custom field types the API can store; mirrors `isCustomFieldTypeSupported`.
const CUSTOM_VALUE_TYPES = new Set([
  'text',
  'multiline_text',
  'location',
  'phone',
  'email',
  'url',
  'urn',
  'single_select',
  'number',
  'currency',
  'checkbox',
  'date',
  'date_time',
  'multi_select',
  'email_addresses',
  'phone_numbers',
]);

function isEditable(field: CrmFieldDefinition) {
  if (EDITABLE_KEYS.has(field.key) || field.type === 'tags') return true;
  return field.kind === 'custom' && CUSTOM_VALUE_TYPES.has(field.type);
}

/** Reads a custom value from the column that matches the field's type. */
function customFieldValue(value: CrmFieldValue, type: string | undefined): unknown {
  switch (type) {
    case 'number':
    case 'currency':
      return value.numberValue ?? null;
    case 'checkbox':
      return value.booleanValue ?? null;
    case 'date':
      // Dates are stored at midnight UTC; keep only the calendar day.
      return value.dateValue?.slice(0, 10) ?? null;
    case 'date_time':
      return value.dateValue ?? null;
    case 'multi_select':
    case 'email_addresses':
    case 'phone_numbers':
      return value.listValue;
    default:
      return value.textValue ?? null;
  }
}

// People fields stored in their own column that can be edited from a view.
// Mirrors the API's column map; everything else is computed, not stored, or
// points at another record (companies, deals, the current company).
const EDITABLE_KEYS = new Set([
  'firstName',
  'lastName',
  'headline',
  'summary',
  'location',
  'title',
  'linkedinUrl',
  'email',
  'phone',
  'leadSource',
  'persona',
  'labels',
  'convertedAt',
  'skills',
  'languages',
  'isPremium',
  'isOpenLink',
  'isJobSeeker',
  'lifecycleStage',
  'connectionStatus',
  'outreachStatus',
]);

// View field keys whose `Person` property has a different name.
const PERSON_PROPERTIES: Record<string, keyof CrmPerson> = {
  title: 'currentTitle',
  linkedinUrl: 'profileUrl',
  email: 'emails',
  phone: 'phones',
};

const LIST_TYPES = new Set(['multi_select', 'email_addresses', 'phone_numbers']);

/** Builds the custom value row the API would store for `value`, keyed by the field's type. */
function customValueFor(field: CrmFieldDefinition, value: unknown): CrmFieldValue {
  // Apollo needs the type name to write the row into its cache.
  const row: CrmFieldValue & { __typename: string } = {
    __typename: 'CrmFieldValueRecord',
    fieldId: field.id,
    fieldKey: field.key,
    textValue: null,
    numberValue: null,
    booleanValue: null,
    dateValue: null,
    listValue: [],
  };

  if (value === null || value === undefined || value === '') return row;

  switch (field.type) {
    case 'number':
    case 'currency':
      return { ...row, numberValue: Number(value) };
    case 'checkbox':
      return { ...row, booleanValue: Boolean(value) };
    case 'date':
    case 'date_time':
      return { ...row, dateValue: String(value) };
    default:
      return LIST_TYPES.has(field.type)
        ? { ...row, listValue: Array.isArray(value) ? value.map(String) : [] }
        : { ...row, textValue: String(value) };
  }
}

/**
 * The person as the API will return it after `fieldKey` is set to `value`, so
 * views show the change before the server answers. The server's reply replaces it.
 */
function optimisticPerson(person: CrmPerson, field: CrmFieldDefinition, value: unknown): CrmPerson {
  if (field.kind === 'custom') {
    const others = (person.customFieldValues ?? []).filter((item) => item.fieldKey !== field.key);
    return { ...person, customFieldValues: [...others, customValueFor(field, value)] };
  }

  const property = PERSON_PROPERTIES[field.key] ?? (field.key as keyof CrmPerson);
  const isList = Array.isArray(person[property]);

  return { ...person, [property]: value ?? (isList ? [] : null) };
}

// Status columns always hold a value, so they cannot be cleared.
const REQUIRED_KEYS = ['lifecycleStage', 'connectionStatus', 'outreachStatus'];

const SALES_NAVIGATOR_LEAD_URL = 'https://www.linkedin.com/sales/lead/';

interface TagContext {
  tags: CrmTag[];
  groups: CrmTagGroup[];
}

function toViewField(field: CrmFieldDefinition, tagContext?: TagContext): CrmViewField {
  const isTags = field.type === 'tags';

  return {
    id: field.id,
    key: field.key,
    label: field.label,
    type: field.type,
    options: field.options,
    readonly: !isEditable(field),
    required: REQUIRED_KEYS.includes(field.key) || Boolean(field.required),
    ...(isTags && {
      tagGroupId: field.tagGroupId ?? null,
      tagGroupName:
        tagContext?.groups.find((group) => group.id === field.tagGroupId)?.name ?? null,
      tags: tagContext?.tags ?? [],
    }),
  };
}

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

/** Maps a person onto the keys of the People object definition. */
function toViewRecord(
  person: CrmPerson,
  fieldTypes: Map<string, string>,
  tagNames: Map<string, string>,
): CrmViewRecord {
  const customValues = Object.fromEntries(
    (person.customFieldValues ?? []).map((value) => [
      value.fieldKey,
      customFieldValue(value, fieldTypes.get(value.fieldKey)),
    ]),
  );
  // Tag names are unique in a workspace, so views search, sort and filter by them.
  const tagValues = Object.fromEntries(
    (person.tagValues ?? []).map((value) => [
      value.fieldKey,
      value.tagIds.flatMap((tagId) => tagNames.get(tagId) ?? []),
    ]),
  );
  const primaryCompany = person.companyRelationships.find((relationship) => relationship.isPrimary);
  const companyNames = person.companyRelationships.map((relationship) => relationship.company.name);

  return {
    // Custom field keys never match standard ones: field keys are unique per object.
    ...customValues,
    ...person,
    ...tagValues,
    name:
      [person.firstName, person.lastName].filter(Boolean).join(' ') ||
      person.publicIdentifier ||
      'Unnamed person',
    title: person.currentTitle,
    linkedinUrl: person.profileUrl,
    linkedinSnProfile: person.salesNavigatorId
      ? `${SALES_NAVIGATOR_LEAD_URL}${person.salesNavigatorId}`
      : null,
    profileImage: person.profileImageUrl,
    recordId: person.id,
    email: person.emails ?? [],
    phone: person.phones ?? [],
    positions: formatPositions(person),
    education: formatEducations(person),
    company: primaryCompany?.company.name ?? null,
    companies: companyNames,
    currentCompanyName:
      primaryCompany?.company.name || companyNames.join(', ') || person.currentCompanyName,
  };
}

export function useCrmPeopleList() {
  const {
    records: people,
    loading: recordsLoading,
    error: recordsError,
    refetch,
  } = useCrmPeople();

  const { workspaceId } = useCrmWorkspaceRoute();

  // The definitions change rarely, so cached ones render at once while a fresh copy loads.
  const definitionsQuery = useQuery<CrmObjectDefinitionsResult, { workspaceId: string }>(
    definitionsDocument,
    {
      variables: computed(() => ({ workspaceId: workspaceId.value ?? '' })),
      fetchPolicy: 'cache-and-network',
      enabled: computed(() => Boolean(workspaceId.value)),
    },
  );

  const peopleDefinition = computed(() =>
    definitionsQuery.result.value?.crmObjectDefinitions.find(
      (definition) => definition.key === 'people',
    ),
  );

  const objectId = computed(() => peopleDefinition.value?.id ?? '');
  const objectFields = computed(() => peopleDefinition.value?.fields ?? []);

  // Records are typed and shown through their fields, so the list waits for both.
  const fieldsReady = computed(() => Boolean(definitionsQuery.result.value));

  const loading = computed(
    () => recordsLoading.value || (!fieldsReady.value && !definitionsQuery.error.value),
  );

  const error = computed(() => recordsError.value ?? definitionsQuery.error.value ?? null);

  function retry() {
    if (recordsError.value) void refetch();
    if (definitionsQuery.error.value) void definitionsQuery.refetch();
  }

  const hasTagsFields = computed(() => objectFields.value.some((field) => field.type === 'tags'));
  const tagsQuery = useCrmTags({ enabled: hasTagsFields });
  const tagGroupsQuery = useCrmTagGroups({ enabled: hasTagsFields });

  const viewFields = computed(() =>
    objectFields.value.map((field) =>
      toViewField(field, { tags: tagsQuery.records.value, groups: tagGroupsQuery.records.value }),
    ),
  );
  const viewRecords = computed(() => {
    if (!fieldsReady.value) return [];

    const fieldTypes = new Map(objectFields.value.map((field) => [field.key, field.type]));
    const tagNames = new Map(tagsQuery.records.value.map((tag) => [tag.id, tag.name]));
    return people.value.map((person) => toViewRecord(person, fieldTypes, tagNames));
  });
  const companyDialogOpen = ref(false);
  const { records: companies } = useCrmCompanies(computed(() => companyDialogOpen.value));
  const { deletePerson, removingPerson, updatePersonField } = useCrmPeopleMutations();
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

  const personName = (person: CrmPerson) =>
    [person.firstName, person.lastName].filter(Boolean).join(' ') || 'Person';

  const updateSuccessText = (person: CrmPerson, field: CrmFieldDefinition, value: unknown) => {
    const name = personName(person);
    const viewField = toViewField(field);

    if (fieldKind(viewField) === 'select' && value !== null && value !== undefined) {
      return `${name} moved to ${formatFieldValue(value, viewField)}.`;
    }

    return `${field.label} updated for ${name}.`;
  };

  // The mutation returns the whole person, so Apollo's cache updates every view in place:
  // no refetch, and the optimistic copy is rolled back on its own if the save fails.
  const updateField = (personId: string, fieldKey: string, value: unknown) => {
    const field = objectFields.value.find((item) => item.key === fieldKey);
    const person = people.value.find((item) => item.id === personId);
    if (!field || !person) return Promise.resolve();

    // A tags value can create tags, so it waits for the server and then
    // reloads the tags to show their names and counts.
    if (field.type === 'tags') {
      return run(
        async () => {
          await updatePersonField({
            variables: {
              personId,
              fieldKey,
              value: value === undefined || value === null ? null : JSON.stringify(value),
            },
          });
          await tagsQuery.refetch();
        },
        `Could not update ${field.label.toLocaleLowerCase()}.`,
        `${field.label} updated for ${personName(person)}.`,
      );
    }

    return run(
      () =>
        updatePersonField({
          variables: {
            personId,
            fieldKey,
            value: value === undefined || value === null ? null : JSON.stringify(value),
          },
          optimisticResponse: {
            updatePersonField: optimisticPerson(person, field, value),
          },
        }),
      `Could not update ${field.label.toLocaleLowerCase()}.`,
      updateSuccessText(person, field, value),
    );
  };

  return {
    people,
    workspaceId,
    objectId,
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
