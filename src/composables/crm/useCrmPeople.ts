import { computed, type MaybeRefOrGetter } from 'vue';
import { toValue } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@vue/apollo-composable';
import crmPeopleSource from '@/graphql/operations/crm-people.graphql?raw';
import saveCrmPersonSource from '@/graphql/operations/save-crm-person.graphql?raw';
import deleteCrmPersonSource from '@/graphql/operations/delete-crm-person.graphql?raw';
import updatePersonFieldSource from '@/graphql/operations/update-person-field.graphql?raw';
import resetPersonFieldSource from '@/graphql/operations/reset-person-field.graphql?raw';
import personStatusSource from '@/graphql/operations/crm-person-status.graphql?raw';
import type { SaveCrmCompanyDetails } from '@/composables/crm/useCrmCompanies';
import type { LeadDetails } from '@/helpers/person-details-helper';
import type { CrmPerson, CrmPersonCompanyRelationship } from '@/types/crm/data';
import type { LinkedInPersonIds } from '@/helpers/crm-person-helper';
import { useCrmQuery } from '@/composables/crm/useCrmQuery';

export function useCrmPeople(enabled: MaybeRefOrGetter<boolean> = true) {
  const query = useCrmQuery<CrmPerson[]>(crmPeopleSource, { enabled });
  return { ...query, records: computed(() => query.result.value?.people ?? []) };
}

export interface SaveCrmPersonPositionInput {
  linkedinPositionId: string;
  title?: string;
  companyName?: string;
  companyLinkedinUrn?: string;
  /** Name of the linked LinkedIn page; `companyName` is what the person wrote. */
  companyPageName?: string;
  /** Stored when the company has no logo yet. */
  companyLogoUrl?: string;
  /** Fill what the company does not have yet. */
  companyDetails?: SaveCrmCompanyDetails;
  location?: string;
  description?: string;
  startYear?: number;
  startMonth?: number;
  endYear?: number;
  endMonth?: number;
  isCurrent: boolean;
}

export interface SaveCrmPersonEducationInput {
  linkedinEducationId: string;
  schoolName?: string;
  schoolLinkedinUrn?: string;
  degree?: string;
  fieldsOfStudy?: string[];
  startYear?: number;
  endYear?: number;
}

/**
 * Profile data to save. At least one stable identifier is required; omitted
 * fields keep their saved value, and `positions` / `educations` replace the
 * saved list when given. Companies of the positions are saved with them.
 */
export interface SaveCrmPersonInput extends LeadDetails {
  linkedinMemberId?: string;
  salesNavigatorId?: string;
  linkedinProfileId?: string;
  publicIdentifier?: string;
  profileUrl?: string;
  firstName?: string;
  lastName?: string;
  headline?: string;
  summary?: string;
  location?: string;
  currentTitle?: string;
  /** Company of the main position; primary unless a member chose another. */
  currentCompanyName?: string;
  currentCompanyLinkedinUrn?: string;
  profileImageUrl?: string;
  skills?: string[];
  languages?: string[];
  isPremium?: boolean;
  isOpenLink?: boolean;
  isJobSeeker?: boolean;
  positions?: SaveCrmPersonPositionInput[];
  /** Only some positions are known, so saved ones that are missing are kept. */
  positionsArePartial?: boolean;
  educations?: SaveCrmPersonEducationInput[];
}

export function useCrmPeopleMutations() {
  const save = useMutation<
    {
      savePerson: {
        id: string;
        linkedinMemberId?: string | null;
        salesNavigatorId?: string | null;
        lifecycleStage?: string | null;
        connectionStatus: string;
        outreachStatus: string;
        companyRelationships: CrmPersonCompanyRelationship[];
      };
    },
    { input: SaveCrmPersonInput }
  >(gql(saveCrmPersonSource) as DocumentNode);
  const remove = useMutation<{ deletePerson: boolean }, { personId: string }>(
    gql(deleteCrmPersonSource) as DocumentNode,
  );
  const updateField = useMutation<
    { updatePersonField: Partial<CrmPerson> & { id: string } },
    { personId: string; fieldKey: string; value: string | null }
  >(gql(updatePersonFieldSource) as DocumentNode);
  const resetField = useMutation<
    { resetPersonField: Partial<CrmPerson> & { id: string } },
    { personId: string; fieldKey: string }
  >(gql(resetPersonFieldSource) as DocumentNode);

  return {
    savePerson: save.mutate,
    deletePerson: remove.mutate,
    updatePersonField: updateField.mutate,
    resetPersonField: resetField.mutate,
    savingPerson: save.loading,
    removingPerson: remove.loading,
  };
}

/** A saved person with the values that LinkedIn fills. */
export type SavedCrmPerson = Pick<
  CrmPerson,
  | 'id'
  | 'linkedinMemberId'
  | 'salesNavigatorId'
  | 'profileUrl'
  | 'firstName'
  | 'lastName'
  | 'headline'
  | 'summary'
  | 'location'
  | 'currentTitle'
  | 'skills'
  | 'languages'
  | 'isPremium'
  | 'isOpenLink'
  | 'isJobSeeker'
  | 'linkedInConnections'
  | 'sharedConnections'
  | 'connectionDegree'
  | 'connectionStatus'
  | 'latestActivityType'
  | 'latestActivityAt'
  | 'skillEndorsements'
  | 'volunteerExperience'
  | 'manualProperties'
  | 'positions'
  | 'educations'
  | 'updatedAt'
> & {
  companyRelationships?: Pick<CrmPersonCompanyRelationship, 'companyId' | 'isPrimary'>[];
};

/**
 * Looks up whether a LinkedIn member is saved in the CRM by their stable IDs,
 * so the answer holds even after their name or profile URL changes.
 */
export function useCrmPersonStatus(
  ids: MaybeRefOrGetter<LinkedInPersonIds>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  const variables = computed(() => {
    const { linkedinMemberId, salesNavigatorId } = toValue(ids);
    return {
      linkedinMemberId: linkedinMemberId ?? null,
      salesNavigatorId: salesNavigatorId ?? null,
    };
  });

  const query = useQuery<
    { person: SavedCrmPerson | null },
    { linkedinMemberId: string | null; salesNavigatorId: string | null }
  >(gql(personStatusSource) as DocumentNode, {
    variables,
    fetchPolicy: 'network-only',
    enabled: computed(
      () =>
        toValue(enabled) &&
        Boolean(variables.value.linkedinMemberId || variables.value.salesNavigatorId),
    ),
  });

  return {
    isSaved: computed(() => !!query.result.value?.person),
    recordId: computed(() => query.result.value?.person?.id),
    record: computed(() => query.result.value?.person ?? null),
    refetch: query.refetch,
    loading: query.loading,
    error: query.error,
  };
}
