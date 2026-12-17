import { gql, type DocumentNode } from '@apollo/client';
import { useQuery } from '@vue/apollo-composable';
import { toValue, watch, type MaybeRefOrGetter } from 'vue';
import { workspaceContext } from '@/graphql/workspace-context';

export interface CrmQueryOptions {
  enabled?: MaybeRefOrGetter<boolean>;
  /** Query this workspace instead of the one in the route. */
  workspaceId?: MaybeRefOrGetter<string | null | undefined>;
}

export function useCrmQuery<TData>(source: string, options: CrmQueryOptions = {}) {
  const { enabled = true, workspaceId } = options;
  const scoped = workspaceId !== undefined;

  const query = useQuery<{ [key: string]: TData }>(gql(source) as DocumentNode, () => ({
    fetchPolicy: 'network-only',
    enabled: toValue(enabled) && (!scoped || !!toValue(workspaceId)),
    context: workspaceContext(toValue(workspaceId)),
  }));

  // A new context alone does not re-run the query.
  if (scoped) {
    watch(
      () => toValue(workspaceId),
      (id, previous) => {
        if (id && previous && id !== previous) void query.refetch();
      },
      { flush: 'post' },
    );
  }

  return query;
}
