import { gql, type DocumentNode } from '@apollo/client';
import { useQuery } from '@vue/apollo-composable';
import type { MaybeRefOrGetter } from 'vue';

export function useCrmQuery<TData>(source: string, enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery<{ [key: string]: TData }>(gql(source) as DocumentNode, {
    fetchPolicy: 'network-only',
    enabled,
  });
}
