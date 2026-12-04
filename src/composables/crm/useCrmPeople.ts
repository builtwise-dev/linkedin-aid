import { computed, type MaybeRefOrGetter } from 'vue';
import { toValue } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@vue/apollo-composable';
import crmPeopleSource from '@/graphql/operations/crm-people.graphql?raw';
import saveCrmPersonSource from '@/graphql/operations/save-crm-person.graphql?raw';
import deleteCrmPersonSource from '@/graphql/operations/delete-crm-person.graphql?raw';
import updatePersonStatusSource from '@/graphql/operations/update-person-status.graphql?raw';
import personStatusSource from '@/graphql/operations/crm-person-status.graphql?raw';
import type { CrmPerson } from '@/types/crm/data';
import { useCrmQuery } from '@/composables/crm/useCrmQuery';

export function useCrmPeople(enabled: MaybeRefOrGetter<boolean> = true) {
  const query = useCrmQuery<CrmPerson[]>(crmPeopleSource, enabled);
  return { ...query, records: computed(() => query.result.value?.people ?? []) };
}

export interface SaveCrmPersonInput {
  linkedinUrn: string;
  profileUrl?: string;
  firstName?: string;
  lastName?: string;
  headline?: string;
  location?: string;
  currentTitle?: string;
  currentCompanyName?: string;
  currentCompanyLinkedinUrn?: string;
  profileImageUrl?: string;
}

export function useCrmPeopleMutations() {
  const save = useMutation<
    {
      savePerson: {
        id: string;
        linkedinUrn: string;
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

  return {
    savePerson: save.mutate,
    deletePerson: remove.mutate,
    updatePersonStatus: updateStatus.mutate,
    savingPerson: save.loading,
    removingPerson: remove.loading,
  };
}

interface SavedPerson {
  id: string;
  linkedinUrn: string;
}

interface LookupVariables {
  linkedinUrn: string;
}

export function useCrmPersonStatus(
  linkedinUrn: MaybeRefOrGetter<string | undefined>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  const query = useQuery<{ person: SavedPerson | null }, LookupVariables>(
    gql(personStatusSource) as DocumentNode,
    {
      variables: computed(() => ({ linkedinUrn: toValue(linkedinUrn) || '' })),
      fetchPolicy: 'network-only',
      enabled,
    },
  );

  return {
    isSaved: computed(() => !!query.result.value?.person),
    recordId: computed(() => query.result.value?.person?.id),
    loading: query.loading,
    error: query.error,
  };
}
