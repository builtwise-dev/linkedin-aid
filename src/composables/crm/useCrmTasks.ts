import { computed, type MaybeRefOrGetter } from 'vue';
import crmTasksSource from '@/graphql/operations/crm-tasks.graphql?raw';
import type { CrmTask } from '@/types/crm/data';
import { useCrmQuery } from '@/composables/crm/useCrmQuery';

export function useCrmTasks(enabled: MaybeRefOrGetter<boolean> = true) {
  const query = useCrmQuery<CrmTask[]>(crmTasksSource, { enabled });
  return { ...query, records: computed(() => query.result.value?.crmTasks ?? []) };
}
