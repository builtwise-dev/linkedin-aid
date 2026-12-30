import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { watchDebounced } from '@vueuse/core';
import { browser } from 'wxt/browser';
import { MessageType } from '@/constants/message-types';
import { useCrmPeople } from '@/composables/crm/useCrmPeople';
import { db } from '@/db/schema';
import {
  createApprovedCrmUpdate,
  getCrmUpdateSuggestions,
  getRequestedCrmStatus,
} from '@/helpers/connection-request-crm-helper';
import { useDataStore } from '@/store/data-store';

/** Connection requests captured in this browser that would change people of the workspace. */
export function useCrmConnectionRequestUpdates(workspaceId: MaybeRefOrGetter<string | undefined>) {
  const { connectionRequests } = useDataStore();
  // Shares the query with the other CRM pages, so it is not sent again.
  const { records: people, refetch } = useCrmPeople(() => !!toValue(workspaceId));

  const suggestions = computed(() => {
    const id = toValue(workspaceId);
    return id ? getCrmUpdateSuggestions(connectionRequests.value, people.value, id) : [];
  });

  /** What needs the member; updates on their way do not. */
  const attentionCount = computed(
    () => suggestions.value.filter(({ isUpdating }) => !isUpdating).length,
  );

  // The background script saves the updates, so the pages show them only after a refetch.
  const savedKeys = computed(() =>
    connectionRequests.value
      .filter(({ crm }) => crm?.state === 'saved' && crm.workspaceId === toValue(workspaceId))
      .map(({ id, crm }) => `${id}:${crm?.status}`)
      .join(),
  );
  watchDebounced(
    [savedKeys, () => toValue(workspaceId)],
    ([keys, id], [previousKeys, previousId]) => {
      if (id && id === previousId && keys !== previousKeys) void refetch();
    },
    { debounce: 1000, maxWait: 5000 },
  );

  const startSync = () =>
    browser.runtime.sendMessage({ type: MessageType.SYNC_CONNECTION_REQUESTS });

  const update = async (requestIds: string[]) => {
    const id = toValue(workspaceId);
    if (!id) return;

    await db.connectionRequests
      .where('id')
      .anyOf(requestIds)
      .modify((request) => {
        request.crm = createApprovedCrmUpdate(request, id);
      });
    await startSync();
  };

  const dismiss = async (requestId: string) => {
    await db.connectionRequests
      .where('id')
      .equals(requestId)
      .modify((request) => {
        request.crm = {
          status: getRequestedCrmStatus(request),
          state: 'skipped',
          reason: 'dismissed by you',
          workspaceId: toValue(workspaceId),
        };
      });
  };

  return { suggestions, attentionCount, update, dismiss };
}
