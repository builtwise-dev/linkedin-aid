import { computed, type MaybeRefOrGetter } from 'vue';
import crmTagsSource from '@/graphql/operations/crm-tags.graphql?raw';
import type { CrmTag } from '@/types/crm/data';
import { useCrmQuery } from '@/composables/crm/useCrmQuery';

export function useCrmTags(enabled: MaybeRefOrGetter<boolean> = true) {
  const query = useCrmQuery<CrmTag[]>(crmTagsSource, enabled);
  return { ...query, records: computed(() => query.result.value?.crmTags ?? []) };
}
