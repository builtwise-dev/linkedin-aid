import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useQuery } from '@vue/apollo-composable';
import membersSource from '@/graphql/operations/workspace-members.graphql?raw';
import type { CrmWorkspaceMember } from '@/composables/crm/useCrmWorkspaces';

const membersDocument = gql(membersSource) as DocumentNode;

/** The members of a workspace, loaded while `enabled`. */
export function useCrmWorkspaceMembers(
  workspaceId: MaybeRefOrGetter<string | null | undefined>,
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  const query = useQuery<{ workspaceMembers: CrmWorkspaceMember[] }, { workspaceId: string }>(
    membersDocument,
    {
      variables: computed(() => ({ workspaceId: toValue(workspaceId) ?? '' })),
      fetchPolicy: 'cache-and-network',
      enabled: computed(() => toValue(enabled) && Boolean(toValue(workspaceId))),
    },
  );

  return computed(() => query.result.value?.workspaceMembers ?? []);
}
