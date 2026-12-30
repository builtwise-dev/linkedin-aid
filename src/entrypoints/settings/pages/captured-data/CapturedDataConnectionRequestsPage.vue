<script lang="ts" setup>
import { computed, onActivated, ref, watch } from 'vue';
import { useLocalStorage } from '@vueuse/core';
import { browser } from 'wxt/browser';
import { MessageType } from '@/constants/message-types';
import { db } from '@/db/schema';
import { useCapturedData } from '@/composables/captured-data/useCapturedData';
import { useCapturedEntityList } from '@/composables/captured-data/useCapturedEntityList';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import { useDataStore } from '@/store/data-store';
import ConnectionRequestPreview from '@/components/connection-requests/ConnectionRequestPreview.vue';
import type { ConnectionRequestStatus } from '@/types/connection-request/connection-request';
import type { Lead } from '@/types/linkedin/lead/lead';

const { searchQuery, connectionRequests, openDetail } = useCapturedData();

const { connectionRequests: storedRequests } = useDataStore();
const hasStoredRequests = computed(() => storedRequests.value.length > 0);

// Tries the waiting CRM updates again
onActivated(() => {
  void browser.runtime
    .sendMessage({ type: MessageType.SYNC_CONNECTION_REQUESTS })
    .catch((error: unknown) => {
      console.error('Failed to start the CRM sync.', error);
    });
});

// Tips, shown as alerts until closed and always readable in the menu
const tips = [
  {
    id: 'supported-pages',
    type: 'warning',
    title: 'Supported pages',
    text: 'Only requests sent from regular LinkedIn profile pages (linkedin.com/in/…) are captured.',
    details: 'Sales Navigator, search results, My Network and other pages are not supported yet.',
  },
  {
    id: 'acceptance',
    type: 'info',
    title: 'Accepted requests',
    text: 'A request becomes accepted once you see that person in Sales Navigator as a 1st-degree connection.',
    details: undefined,
  },
  {
    id: 'retention',
    type: 'info',
    title: 'Retention',
    text: 'Requests and their notes are kept until you remove them, whatever the data retention setting.',
    details: undefined,
  },
] as const;

const closedTipIds = useLocalStorage<string[]>('connection-requests-closed-tips', []);

const isTipClosed = (id: string) => closedTipIds.value.includes(id);
const openTips = computed(() => tips.filter(({ id }) => !isTipClosed(id)));

const closeTip = (id: string) => {
  closedTipIds.value = [...closedTipIds.value, id];
};

const reopenTip = (id: string) => {
  closedTipIds.value = closedTipIds.value.filter((closedId) => closedId !== id);
};

const statusFilter = ref<'all' | ConnectionRequestStatus>('all');

const statusOptions = computed(() => {
  const accepted = connectionRequests.value.filter(({ status }) => status === 'accepted').length;

  return [
    { title: 'Any status', value: 'all' },
    { title: `Pending (${connectionRequests.value.length - accepted})`, value: 'pending' },
    { title: `Accepted (${accepted})`, value: 'accepted' },
  ];
});

const filteredRequests = computed(() =>
  connectionRequests.value.filter(
    ({ status }) => statusFilter.value === 'all' || status === statusFilter.value,
  ),
);

const {
  page,
  pageCount,
  paginatedEntities: paginatedRequests,
  selectedIds,
  toggleSelection,
  clearSelection,
  allSelected,
} = useCapturedEntityList(filteredRequests, searchQuery, (request) => request.id);

const hasLeadOnPage = computed(() => paginatedRequests.value.some(({ lead }) => !!lead));

watch(statusFilter, () => {
  page.value = 1;
});

const { confirmAction } = useConfirmDialog();
const { notifySuccess } = useSnackbar();

const clearAll = async () => {
  const confirmed = await confirmAction({
    title: 'Clear all stored connection requests?',
    message:
      'All saved connection requests and their notes will be permanently removed from this device. Requests on LinkedIn are not withdrawn.',
    confirmText: 'Clear',
  });
  if (!confirmed) return;

  await db.connectionRequests.clear();
  clearSelection();
  notifySuccess('Connection requests cleared.');
};

const clearSelected = async () => {
  const ids = Array.from(selectedIds.value);
  if (ids.length === 0) return;

  const confirmed = await confirmAction({
    title: `Clear ${ids.length} selected connection requests?`,
    message: `The ${ids.length} selected connection requests and their notes will be permanently removed from this device. Requests on LinkedIn are not withdrawn.`,
    confirmText: 'Clear',
  });
  if (!confirmed) return;

  await db.connectionRequests.bulkDelete(ids);
  clearSelection();
  notifySuccess(`${ids.length} connection requests cleared.`);
};
</script>

<template>
  <div>
    <div v-if="openTips.length > 0" class="d-flex flex-column ga-2 mb-3">
      <v-alert
        v-for="tip in openTips"
        :key="tip.id"
        :type="tip.type"
        :text="tip.text"
        variant="tonal"
        density="compact"
        closable
        @click:close="closeTip(tip.id)"
      />
    </div>

    <div class="d-flex flex-wrap align-center ga-2 mb-3">
      <template v-if="hasStoredRequests">
        <v-checkbox
          v-model="allSelected"
          label="Select All"
          hide-details
          density="compact"
          color="primary"
          class="flex-grow-0"
        />

        <v-select
          v-model="statusFilter"
          :items="statusOptions"
          aria-label="Filter by status"
          density="compact"
          variant="outlined"
          hide-details
          class="filter"
        />
      </template>

      <v-spacer />

      <v-menu :close-on-content-click="false" location="bottom end">
        <template #activator="{ props }">
          <v-btn v-bind="props" variant="text" size="small" prepend-icon="mdi-help-circle-outline">
            How it works
          </v-btn>
        </template>

        <v-card max-width="420">
          <v-card-text class="d-flex flex-column ga-4">
            <div v-for="tip in tips" :key="tip.id">
              <div class="text-title-small mb-1">{{ tip.title }}</div>

              <div class="text-body-medium text-medium-emphasis">
                {{ tip.text }} {{ tip.details }}
              </div>

              <v-btn
                v-if="isTipClosed(tip.id)"
                variant="text"
                size="small"
                color="primary"
                class="mt-1 ml-n3"
                @click="reopenTip(tip.id)"
              >
                Show on page
              </v-btn>
            </div>
          </v-card-text>
        </v-card>
      </v-menu>

      <template v-if="hasStoredRequests">
        <v-btn
          color="error"
          variant="outlined"
          size="small"
          :disabled="selectedIds.size === 0"
          @click="clearSelected"
        >
          Clear Selected ({{ selectedIds.size }})
        </v-btn>

        <v-btn color="error" size="small" @click="clearAll">Clear All</v-btn>
      </template>
    </div>

    <template v-if="filteredRequests.length > 0">
      <template v-for="(request, index) in paginatedRequests" :key="request.id">
        <ConnectionRequestPreview
          :request="request"
          :selected="selectedIds.has(request.id)"
          :reserve-actions="hasLeadOnPage"
          @update:selected="(selected) => toggleSelection(request.id, selected)"
        >
          <template #actions>
            <v-btn
              v-if="request.lead"
              density="comfortable"
              icon="mdi-note-text-outline"
              variant="text"
              title="View full info"
              aria-label="View full info"
              @click="openDetail(request.lead as Lead)"
            />
          </template>
        </ConnectionRequestPreview>

        <v-divider v-if="index < paginatedRequests.length - 1" class="my-1" />
      </template>

      <v-pagination
        v-if="pageCount > 1"
        v-model="page"
        :length="pageCount"
        :total-visible="5"
        density="compact"
        class="mt-4"
      />
    </template>

    <div v-else-if="hasStoredRequests" class="pa-6 text-center text-medium-emphasis">
      <div>No connection requests match.</div>

      <v-btn
        v-if="statusFilter !== 'all'"
        variant="text"
        color="primary"
        class="mt-2"
        @click="statusFilter = 'all'"
      >
        Reset filter
      </v-btn>
    </div>

    <v-empty-state
      v-else
      icon="mdi-account-plus-outline"
      size="56"
      title="No connection requests yet"
      text="Open someone's LinkedIn profile and send a request from there. It will show up here."
    />
  </div>
</template>

<style scoped>
.filter {
  flex: 0 0 150px;
}

/* As tall as the small buttons beside it. */
.filter :deep(.v-field) {
  --v-input-control-height: 28px;
  --v-input-padding-top: 2px;
  --v-field-padding-bottom: 2px;
  font-size: 0.8125rem;
}

.filter :deep(.v-field__input) {
  font-size: inherit;
}
</style>
