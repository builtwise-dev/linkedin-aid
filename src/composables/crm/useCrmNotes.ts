import { computed, type MaybeRefOrGetter } from 'vue';
import crmNotesSource from '@/graphql/operations/crm-notes.graphql?raw';
import type { CrmNote } from '@/types/crm/data';
import { useCrmQuery } from '@/composables/crm/useCrmQuery';

export function useCrmNotes(enabled: MaybeRefOrGetter<boolean> = true) {
  const query = useCrmQuery<CrmNote[]>(crmNotesSource, { enabled });
  return { ...query, records: computed(() => query.result.value?.crmNotes ?? []) };
}
