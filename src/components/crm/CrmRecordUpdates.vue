<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { useSnackbar } from '@/composables/useSnackbar';
import type { CrmRecordUpdates } from '@/composables/crm/useCrmRecordUpdates';
import type { CrmChange } from '@/helpers/crm-changes-helper';
import { getRelativeTime } from '@/helpers/date-helper';
import CrmRecordChangesDialog from '@/components/crm/CrmRecordChangesDialog.vue';
import AppAvatar from '@/components/ui/AppAvatar.vue';

interface Props {
  title: string;
  description: string;
  updates: CrmRecordUpdates;
  /** Shown for records without an image; people have their own. */
  icon?: string;
}
const props = defineProps<Props>();

const PAGE_SIZE = 20;

/** The rest is in the comparison. */
const SHOWN_CHANGES = 3;

const { notifyError, notifyUndo, errorText } = useSnackbar();
const titleId = useId();

const items = computed(() => props.updates.items);
const visibleCount = ref(PAGE_SIZE);
const visibleItems = computed(() => items.value.slice(0, visibleCount.value));
const hiddenCount = computed(() => items.value.length - visibleItems.value.length);

/** Changes that may be outdated have to be updated one by one. */
const idsToUpdate = computed(() =>
  items.value
    .filter(({ isUpdating, isRecordNewer }) => !isUpdating && !isRecordNewer)
    .map(({ recordId }) => recordId),
);

/** The record in the comparison; also set by links that open one. */
const comparedId = defineModel<string>('comparedId');
const compared = computed(() => items.value.find(({ recordId }) => recordId === comparedId.value));
const isComparing = computed({
  get: () => !!compared.value,
  set: (open) => {
    if (!open) comparedId.value = undefined;
  },
});

/** An update saves these too, so the row names them. */
const moreChanges = (changes: CrmChange[]) =>
  changes
    .slice(SHOWN_CHANGES)
    .map(({ label }) => label)
    .join(', ');

const updateCompared = (changeKeys: string[]) => {
  const recordId = comparedId.value;
  comparedId.value = undefined;
  if (recordId) void run(() => props.updates.updateSelected(recordId, changeKeys));
};

const run = async (action: () => Promise<void>) => {
  try {
    await action();
  } catch (error) {
    notifyError(errorText(error, 'Could not change this update.'));
  }
};

const dismissWithUndo = (dismissItem: () => Promise<() => Promise<void>>, name: string) =>
  run(async () => {
    const undo = await dismissItem();
    notifyUndo(`Dismissed the update of ${name}.`, () => void run(undo));
  });
</script>

<template>
  <section :aria-labelledby="titleId">
    <div class="d-flex align-center ga-2 px-4 pt-4 pb-1">
      <h2 :id="titleId" class="text-title-small">{{ title }} ({{ items.length }})</h2>

      <v-spacer />

      <v-btn
        v-if="items.length > 1"
        size="small"
        variant="tonal"
        color="primary"
        :disabled="idsToUpdate.length === 0"
        @click="run(() => updates.update(idsToUpdate))"
      >
        Update all
      </v-btn>
    </div>

    <p class="text-body-small text-medium-emphasis ma-0 px-4 pb-2">{{ description }}</p>

    <template v-for="(item, index) in visibleItems" :key="item.recordId">
      <v-divider v-if="index > 0" />

      <div class="d-flex align-start ga-3 px-4 py-3">
        <AppAvatar
          :src="item.imageUrl"
          :alt="item.name"
          :shape="icon ? 'square' : 'circle'"
          size="sm"
        >
          <template v-if="icon" #placeholder>
            <v-icon :icon="icon" size="16" />
          </template>
        </AppAvatar>

        <div class="flex-grow-1 details">
          <button
            type="button"
            class="compare"
            aria-haspopup="dialog"
            :disabled="item.isUpdating"
            @click="comparedId = item.recordId"
          >
            <span class="d-block text-body-medium font-weight-medium text-truncate">
              {{ item.name }}
            </span>

            <span
              v-for="change in item.changes.slice(0, SHOWN_CHANGES)"
              :key="change.key"
              class="d-block text-body-small mt-1"
            >
              <span class="d-block text-medium-emphasis">{{ change.label }}</span>

              <span v-if="change.from" class="text-medium-emphasis">{{ change.from }}</span>
              <v-icon
                v-if="change.from"
                icon="mdi-arrow-right"
                size="14"
                class="mx-1"
                aria-label="to"
              />
              <span class="font-weight-medium">{{ change.to }}</span>
            </span>

            <span
              v-if="item.changes.length > SHOWN_CHANGES"
              class="d-block text-body-small text-medium-emphasis mt-1"
            >
              Also: {{ moreChanges(item.changes) }}
            </span>

            <span class="d-block text-body-small text-primary mt-1">
              {{
                item.allChanges.length > 1
                  ? `Compare all ${item.allChanges.length} differences`
                  : 'Compare'
              }}
            </span>
          </button>

          <div class="text-body-small text-medium-emphasis mt-1">
            Captured {{ getRelativeTime(item.capturedAt) }}
          </div>

          <div v-if="item.isRecordNewer" class="d-flex align-start ga-1 text-body-small mt-1">
            <v-icon icon="mdi-alert-outline" size="14" color="warning" class="mt-1" />
            The CRM was changed after this, so its values may be newer.
          </div>

          <div v-if="item.reason" class="d-flex align-start ga-1 text-body-small mt-1">
            <v-icon icon="mdi-alert-circle-outline" size="14" color="warning" class="mt-1" />
            Not updated: {{ item.reason }}
          </div>

          <div v-if="item.isUpdating" class="d-flex align-center ga-2 text-body-small mt-2">
            <v-progress-circular indeterminate size="14" width="2" color="primary" />
            Updating…
          </div>

          <div v-else class="d-flex ga-1 mt-1 ml-n3">
            <v-btn
              size="small"
              variant="text"
              color="primary"
              :aria-label="`Update ${item.name}`"
              @click="run(() => updates.update([item.recordId]))"
            >
              {{ item.reason ? 'Try again' : 'Update' }}
            </v-btn>

            <v-btn
              size="small"
              variant="text"
              :aria-label="`Dismiss the update of ${item.name}`"
              @click="dismissWithUndo(() => updates.dismiss(item.recordId), item.name)"
            >
              Dismiss
            </v-btn>
          </div>
        </div>
      </div>
    </template>

    <div v-if="hiddenCount > 0" class="px-4 pb-4 text-center">
      <v-btn size="small" variant="text" @click="visibleCount += PAGE_SIZE">
        Show more ({{ hiddenCount }} left)
      </v-btn>
    </div>

    <CrmRecordChangesDialog
      v-if="compared"
      :key="compared.recordId"
      v-model:open="isComparing"
      :record="compared"
      @update="updateCompared"
    />
  </section>
</template>

<style scoped>
.details {
  min-width: 0;
  overflow-wrap: anywhere;
}

.compare {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  border-radius: 4px;
  text-align: start;
  cursor: pointer;
}

.compare:disabled {
  cursor: default;
}

.compare:hover:not(:disabled) .text-primary {
  text-decoration: underline;
}

.compare:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
</style>
