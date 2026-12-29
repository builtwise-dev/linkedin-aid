<script lang="ts" setup>
import { db } from '@/db/schema';
import { useCapturedData } from '@/composables/captured-data/useCapturedData';
import { useCapturedEntityList } from '@/composables/captured-data/useCapturedEntityList';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import { getRelativeTime } from '@/helpers/date-helper';

const { searchQuery, connectionRequests } = useCapturedData();

const {
  page,
  pageCount,
  paginatedEntities: paginatedRequests,
  selectedIds,
  toggleSelection,
  clearSelection,
  allSelected,
} = useCapturedEntityList(connectionRequests, searchQuery, (request) => request.id);

const { confirmAction } = useConfirmDialog();
const { notifySuccess } = useSnackbar();

const formatDate = (timestamp: number) => new Date(timestamp).toLocaleString();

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
    <v-alert
      type="info"
      variant="tonal"
      density="compact"
      title="Only requests sent from regular LinkedIn profile pages are captured"
      class="mb-4"
    >
      Open a person's profile (linkedin.com/in/…) and connect from there. Requests sent from Sales
      Navigator, search results, My Network or other pages are not supported yet and won't appear
      here.

      <div class="mt-2">
        A request becomes accepted once you see that person in Sales Navigator as a 1st-degree
        connection. Requests are kept until you remove them.
      </div>
    </v-alert>

    <div class="d-flex align-center ga-2 mb-3">
      <v-checkbox
        v-model="allSelected"
        label="Select All"
        hide-details
        density="compact"
        color="primary"
      />

      <v-spacer />

      <v-btn
        color="error"
        variant="outlined"
        size="small"
        class="mr-2"
        :disabled="selectedIds.size === 0"
        @click="clearSelected"
      >
        Clear Selected ({{ selectedIds.size }})
      </v-btn>

      <v-btn
        color="error"
        size="small"
        :disabled="connectionRequests.length === 0"
        @click="clearAll"
      >
        Clear All
      </v-btn>
    </div>

    <template v-if="connectionRequests.length > 0">
      <template v-for="(request, index) in paginatedRequests" :key="request.id">
        <div class="d-flex align-start ga-2 py-2">
          <v-checkbox-btn
            :model-value="selectedIds.has(request.id)"
            :aria-label="`Select the request to ${request.name ?? 'LinkedIn member'}`"
            density="compact"
            color="primary"
            class="flex-grow-0"
            @update:model-value="(selected) => toggleSelection(request.id, !!selected)"
          />

          <div class="request-content">
            <a
              :href="request.profileUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="text-primary font-weight-medium"
            >
              {{ request.name ?? 'LinkedIn member' }}
            </a>

            <div v-if="request.headline" class="text-body-medium text-medium-emphasis">
              {{ request.headline }}
            </div>

            <div v-if="request.note" class="request-note text-body-medium mt-1">
              {{ request.note }}
            </div>

            <div class="text-body-small text-medium-emphasis mt-1">
              <span :title="formatDate(request.sentAt)">
                Sent {{ getRelativeTime(request.sentAt) }}
              </span>

              <span v-if="request.acceptedAt" :title="formatDate(request.acceptedAt)">
                · Seen as accepted {{ getRelativeTime(request.acceptedAt) }}
              </span>
            </div>
          </div>

          <v-chip
            size="small"
            variant="tonal"
            :color="request.status === 'accepted' ? 'success' : undefined"
          >
            {{ request.status === 'accepted' ? 'Accepted' : 'Pending' }}
          </v-chip>
        </div>

        <v-divider v-if="index < paginatedRequests.length - 1" />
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

    <div v-else class="pa-6 text-center text-medium-emphasis">
      {{ searchQuery ? 'No connection requests match.' : 'No connection requests stored.' }}
    </div>
  </div>
</template>

<style scoped>
.request-content {
  flex: 1;
  min-width: 0;
}

.request-note {
  white-space: pre-line;
  overflow-wrap: anywhere;
}
</style>
