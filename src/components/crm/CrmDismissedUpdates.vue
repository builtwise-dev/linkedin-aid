<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSnackbar } from '@/composables/useSnackbar';
import type { CrmRecordUpdates } from '@/composables/crm/useCrmRecordUpdates';
import type { CrmUpdateSuggestion } from '@/helpers/connection-request-crm-helper';
import { formatConnectionStatus } from '@/helpers/person-details-helper';
import type { CrmPerson } from '@/types/crm/data';
import AppAvatar from '@/components/ui/AppAvatar.vue';

interface Props {
  requests: CrmUpdateSuggestion<CrmPerson>[];
  people: CrmRecordUpdates;
  companies: CrmRecordUpdates;
  restoreRequest: (requestId: string) => Promise<void>;
}
const props = defineProps<Props>();

interface DismissedRow {
  key: string;
  name: string;
  imageUrl?: string | null;
  icon?: string;
  changes: { key: string; label: string; to: string }[];
  restore: () => Promise<void>;
}

const PAGE_SIZE = 20;

const { notifyError, errorText } = useSnackbar();

const recordRows = ({ dismissedItems, restore }: CrmRecordUpdates, icon?: string) =>
  dismissedItems.map(({ recordId, name, imageUrl, dismissedChanges }): DismissedRow => ({
    key: recordId,
    name,
    imageUrl,
    icon,
    changes: dismissedChanges,
    restore: () => restore(recordId),
  }));

const rows = computed<DismissedRow[]>(() => [
  ...props.requests.map(({ request, person, to }) => ({
    key: `request-${request.id}`,
    name:
      [person.firstName, person.lastName].filter(Boolean).join(' ') ||
      request.name ||
      'LinkedIn member',
    imageUrl: person.profileImageUrl,
    changes: [{ key: 'request', label: 'Connection request', to: formatConnectionStatus(to) }],
    restore: () => props.restoreRequest(request.id),
  })),
  ...recordRows(props.people),
  ...recordRows(props.companies, 'mdi-domain'),
]);

const visibleCount = ref(PAGE_SIZE);
const visibleRows = computed(() => rows.value.slice(0, visibleCount.value));
const hiddenCount = computed(() => rows.value.length - visibleRows.value.length);

const restoreRow = async (row: DismissedRow) => {
  try {
    await row.restore();
  } catch (error) {
    notifyError(errorText(error, 'Could not restore this update.'));
  }
};
</script>

<template>
  <p class="text-body-small text-medium-emphasis ma-0 px-4 pt-4 pb-2">
    Updates you dismissed in this browser. Restoring one brings it back to your notifications.
  </p>

  <template v-for="(row, index) in visibleRows" :key="row.key">
    <v-divider v-if="index > 0" />

    <div class="d-flex align-start ga-3 px-4 py-3">
      <AppAvatar
        :src="row.imageUrl"
        :alt="row.name"
        :shape="row.icon ? 'square' : 'circle'"
        size="sm"
      >
        <template v-if="row.icon" #placeholder>
          <v-icon :icon="row.icon" size="16" />
        </template>
      </AppAvatar>

      <div class="flex-grow-1 details">
        <div class="text-body-medium font-weight-medium text-truncate">{{ row.name }}</div>

        <div v-for="change in row.changes" :key="change.key" class="text-body-small mt-1">
          <span class="text-medium-emphasis">{{ change.label }}:</span>
          {{ change.to }}
        </div>
      </div>

      <v-btn
        size="small"
        variant="text"
        color="primary"
        :aria-label="`Restore the update of ${row.name}`"
        @click="restoreRow(row)"
      >
        Restore
      </v-btn>
    </div>
  </template>

  <div v-if="hiddenCount > 0" class="px-4 pb-4 text-center">
    <v-btn size="small" variant="text" @click="visibleCount += PAGE_SIZE">
      Show more ({{ hiddenCount }} left)
    </v-btn>
  </div>
</template>

<style scoped>
.details {
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
