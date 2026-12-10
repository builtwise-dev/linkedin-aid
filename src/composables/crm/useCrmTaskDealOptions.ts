import { computed, type MaybeRefOrGetter } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useQuery } from '@vue/apollo-composable';
import taskDealOptionsSource from '@/graphql/operations/crm-task-deal-options.graphql?raw';
import type { CrmDealSummary } from '@/types/crm/data';

interface CrmTaskDealOptionsData {
  dealsList: CrmDealSummary[];
  salesPipelines: { id: string; name: string; stages: { id: string; name: string }[] }[];
}

export function useCrmTaskDealOptions(enabled: MaybeRefOrGetter<boolean> = true) {
  const query = useQuery<CrmTaskDealOptionsData>(gql(taskDealOptionsSource) as DocumentNode, {
    fetchPolicy: 'network-only',
    enabled,
  });
  return {
    ...query,
    deals: computed(() => query.result.value?.dealsList ?? []),
    pipelines: computed(() => query.result.value?.salesPipelines ?? []),
  };
}
