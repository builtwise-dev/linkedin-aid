import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation } from '@vue/apollo-composable';
import crmTagsSource from '@/graphql/operations/crm-tags.graphql?raw';
import crmTagGroupsSource from '@/graphql/operations/crm-tag-groups.graphql?raw';
import saveCrmTagSource from '@/graphql/operations/save-crm-tag.graphql?raw';
import deleteCrmTagSource from '@/graphql/operations/delete-crm-tag.graphql?raw';
import saveCrmTagGroupSource from '@/graphql/operations/save-crm-tag-group.graphql?raw';
import deleteCrmTagGroupSource from '@/graphql/operations/delete-crm-tag-group.graphql?raw';
import tagGroupDeletionImpactSource from '@/graphql/operations/crm-tag-group-deletion-impact.graphql?raw';
import { apolloClient } from '@/graphql/client';
import { workspaceContext } from '@/graphql/workspace-context';
import type { CrmTag, CrmTagGroup, CrmTagGroupDeletionImpact } from '@/types/crm/data';
import { useCrmQuery, type CrmQueryOptions } from '@/composables/crm/useCrmQuery';

type WorkspaceId = MaybeRefOrGetter<string | null | undefined>;

export function useCrmTags(options: CrmQueryOptions = {}) {
  const query = useCrmQuery<CrmTag[]>(crmTagsSource, options);
  return { ...query, records: computed(() => query.result.value?.crmTags ?? []) };
}

export function useCrmTagGroups(options: CrmQueryOptions = {}) {
  const query = useCrmQuery<CrmTagGroup[]>(crmTagGroupsSource, options);
  return { ...query, records: computed(() => query.result.value?.crmTagGroups ?? []) };
}

export interface SaveCrmTagVariables {
  id?: string;
  name: string;
  color: string;
  description?: string;
  groupId?: string;
}

/** Pass `workspaceId` on pages outside a workspace route, such as settings. */
export function useCrmTagMutations(workspaceId?: WorkspaceId) {
  const options = () => ({ context: workspaceContext(toValue(workspaceId)) });

  const saveTag = useMutation<{ saveCrmTag: { id: string } }, SaveCrmTagVariables>(
    gql(saveCrmTagSource) as DocumentNode,
    options,
  );
  const deleteTag = useMutation<{ deleteCrmTag: boolean }, { id: string }>(
    gql(deleteCrmTagSource) as DocumentNode,
    options,
  );
  const saveGroup = useMutation<{ saveCrmTagGroup: CrmTagGroup }, { id?: string; name: string }>(
    gql(saveCrmTagGroupSource) as DocumentNode,
    options,
  );
  const deleteGroup = useMutation<
    { deleteCrmTagGroup: boolean },
    { id: string; deleteTags?: boolean }
  >(gql(deleteCrmTagGroupSource) as DocumentNode, options);

  return {
    saveTag: saveTag.mutate,
    deleteTag: deleteTag.mutate,
    saveTagGroup: saveGroup.mutate,
    deleteTagGroup: deleteGroup.mutate,
    savingTag: saveTag.loading,
    savingTagGroup: saveGroup.loading,
    deletingTagGroup: deleteGroup.loading,
  };
}

const tagGroupDeletionImpactDocument = gql(tagGroupDeletionImpactSource) as DocumentNode;

/** What deleting a tag group affects: its tags, their assignments and limited fields. */
export async function fetchCrmTagGroupDeletionImpact(id: string, workspaceId?: string | null) {
  const result = await apolloClient.query<{
    crmTagGroupDeletionImpact: CrmTagGroupDeletionImpact;
  }>({
    query: tagGroupDeletionImpactDocument,
    variables: { id },
    fetchPolicy: 'network-only',
    context: workspaceContext(workspaceId),
  });

  if (!result.data) throw new Error('Could not check what the group affects.');
  return result.data.crmTagGroupDeletionImpact;
}
