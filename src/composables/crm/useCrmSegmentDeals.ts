import { computed, type MaybeRefOrGetter } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useQuery } from '@vue/apollo-composable';
import crmSegmentDealsSource from '@/graphql/operations/crm-segment-deals.graphql?raw';
import type { CrmDealSummary } from '@/types/crm/data';

interface CrmSegmentDealsData {
  dealsList: CrmDealSummary[];
  salesPipelines: { id: string; name: string; stages: { id: string; name: string }[] }[];
}

export function useCrmSegmentDeals(enabled: MaybeRefOrGetter<boolean> = true) {
  const query = useQuery<CrmSegmentDealsData>(gql(crmSegmentDealsSource) as DocumentNode, {
    fetchPolicy: 'network-only',
    enabled,
  });
  return {
    ...query,
    deals: computed(() => query.result.value?.dealsList ?? []),
    pipelines: computed(() => query.result.value?.salesPipelines ?? []),
  };
}
