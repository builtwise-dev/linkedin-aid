import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { watchDebounced } from '@vueuse/core';
import { browser } from 'wxt/browser';
import { MessageType } from '@/constants/message-types';
import { useCrmPeople } from '@/composables/crm/useCrmPeople';
import { db } from '@/db/schema';
import {
  createApprovedCrmUpdate,
  DISMISSED_REASON,
  getCrmUpdateSuggestions,
  getRequestedCrmStatus,
} from '@/helpers/connection-request-crm-helper';
import { useDataStore } from '@/store/data-store';
import type { ConnectionRequestCrmUpdate } from '@/types/connection-request/crm-update';

/** Connection requests captured in this browser that would change people of the workspace. */
export function useCrmConnectionRequestUpdates(workspaceId: MaybeRefOrGetter<string | undefined>) {
  const { connectionRequests } = useDataStore();
  // Shares the query with the other CRM pages, so it is not sent again.
  const { records: people, refetch } = useCrmPeople(() => !!toValue(workspaceId));

  const allSuggestions = computed(() => {
    const id = toValue(workspaceId);
    return id ? getCrmUpdateSuggestions(connectionRequests.value, people.value, id) : [];
  });

  const suggestions = computed(() => allSuggestions.value.filter((item) => !item.isDismissed));
  const dismissedSuggestions = computed(() =>
    allSuggestions.value.filter((item) => item.isDismissed),
  );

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

  /** Puts back what a dismissal replaced, unless the request got another update meanwhile. */
  const restore = async (requestId: string, previous?: ConnectionRequestCrmUpdate) => {
    await db.connectionRequests
      .where('id')
      .equals(requestId)
      .modify((request) => {
        if (request.crm?.reason !== DISMISSED_REASON) return;

        if (previous) request.crm = previous;
        else delete request.crm;
      });
  };

  /** Resolves to a function that takes the dismissal back. */
  const dismiss = async (requestId: string) => {
    let previous: ConnectionRequestCrmUpdate | undefined;

    await db.connectionRequests
      .where('id')
      .equals(requestId)
      .modify((request) => {
        previous = request.crm;
        request.crm = {
          status: getRequestedCrmStatus(request),
          state: 'skipped',
          reason: DISMISSED_REASON,
          workspaceId: toValue(workspaceId),
        };
      });

    return () => restore(requestId, previous);
  };

  return { suggestions, dismissedSuggestions, attentionCount, update, dismiss, restore };
}
