import { computed, type MaybeRefOrGetter } from 'vue';
import { toValue } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@vue/apollo-composable';
import crmPeopleSource from '@/graphql/operations/crm-people.graphql?raw';
import saveCrmPersonSource from '@/graphql/operations/save-crm-person.graphql?raw';
import deleteCrmPersonSource from '@/graphql/operations/delete-crm-person.graphql?raw';
import updatePersonStatusSource from '@/graphql/operations/update-person-status.graphql?raw';
import updatePersonFieldSource from '@/graphql/operations/update-person-field.graphql?raw';
import personStatusSource from '@/graphql/operations/crm-person-status.graphql?raw';
import type { CrmPerson } from '@/types/crm/data';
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
 * saved list when given.
 */
export interface SaveCrmPersonInput {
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
  currentCompanyName?: string;
  currentCompanyLinkedinUrn?: string;
  profileImageUrl?: string;
  skills?: string[];
  languages?: string[];
  isPremium?: boolean;
  isOpenLink?: boolean;
  isJobSeeker?: boolean;
  positions?: SaveCrmPersonPositionInput[];
  educations?: SaveCrmPersonEducationInput[];
}

export function useCrmPeopleMutations() {
  const save = useMutation<
    {
      savePerson: {
        id: string;
        linkedinMemberId?: string | null;
        salesNavigatorId?: string | null;
        lifecycleStage: string;
        connectionStatus: string;
        outreachStatus: string;
      };
    },
    { input: SaveCrmPersonInput }
  >(gql(saveCrmPersonSource) as DocumentNode);
  const remove = useMutation<{ deletePerson: boolean }, { personId: string }>(
    gql(deleteCrmPersonSource) as DocumentNode,
  );
  const updateStatus = useMutation<
    {
      updatePersonStatus: {
        id: string;
        lifecycleStage: string;
        connectionStatus: string;
        outreachStatus: string;
      };
    },
    {
      personId: string;
      lifecycleStage?: string;
      connectionStatus?: string;
      outreachStatus?: string;
    }
  >(gql(updatePersonStatusSource) as DocumentNode);

  const updateField = useMutation<
    { updatePersonField: Partial<CrmPerson> & { id: string } },
    { personId: string; fieldKey: string; value: string | null }
  >(gql(updatePersonFieldSource) as DocumentNode);

  return {
    savePerson: save.mutate,
    deletePerson: remove.mutate,
    updatePersonStatus: updateStatus.mutate,
    updatePersonField: updateField.mutate,
    savingPerson: save.loading,
    removingPerson: remove.loading,
  };
}

interface SavedPerson {
  id: string;
  linkedinMemberId?: string | null;
  salesNavigatorId?: string | null;
}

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
    { person: SavedPerson | null },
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
    loading: query.loading,
    error: query.error,
  };
}
