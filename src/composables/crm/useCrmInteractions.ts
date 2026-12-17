import { computed, type MaybeRefOrGetter } from 'vue';
import crmInteractionsSource from '@/graphql/operations/crm-interactions.graphql?raw';
import type { CrmInteraction } from '@/types/crm/data';
import { useCrmQuery } from '@/composables/crm/useCrmQuery';

export function useCrmInteractions(enabled: MaybeRefOrGetter<boolean> = true) {
  const query = useCrmQuery<CrmInteraction[]>(crmInteractionsSource, { enabled });
  return { ...query, records: computed(() => query.result.value?.crmInteractions ?? []) };
}
