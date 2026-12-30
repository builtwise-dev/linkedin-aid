<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSnackbar } from '@/composables/useSnackbar';
import { formatConnectionStatus } from '@/helpers/person-details-helper';
import { getRelativeTime } from '@/helpers/date-helper';
import type { CrmUpdateSuggestion } from '@/helpers/connection-request-crm-helper';
import type { CrmPerson } from '@/types/crm/data';
import AppAvatar from '@/components/ui/AppAvatar.vue';

interface Props {
  suggestions: CrmUpdateSuggestion<CrmPerson>[];
  update: (requestIds: string[]) => Promise<void>;
  /** Resolves to a function that takes the dismissal back. */
  dismiss: (requestId: string) => Promise<() => Promise<void>>;
}
const props = defineProps<Props>();

const PAGE_SIZE = 20;

const { notifyError, notifyUndo, errorText } = useSnackbar();

const visibleCount = ref(PAGE_SIZE);
const visibleSuggestions = computed(() => props.suggestions.slice(0, visibleCount.value));
const hiddenCount = computed(() => props.suggestions.length - visibleSuggestions.value.length);

const idsToUpdate = computed(() =>
  props.suggestions.filter(({ isUpdating }) => !isUpdating).map(({ request }) => request.id),
);

const getName = ({ person, request }: CrmUpdateSuggestion<CrmPerson>) =>
  [person.firstName, person.lastName].filter(Boolean).join(' ') ||
  request.name ||
  'LinkedIn member';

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
  <section aria-labelledby="connection-request-updates">
    <div class="d-flex align-center ga-2 px-4 pt-4 pb-1">
      <h2 id="connection-request-updates" class="text-title-small">
        Connection requests ({{ suggestions.length }})
      </h2>

      <v-spacer />

      <v-btn
        v-if="suggestions.length > 1"
        size="small"
        variant="tonal"
        color="primary"
        :disabled="idsToUpdate.length === 0"
        @click="run(() => update(idsToUpdate))"
      >
        Update all
      </v-btn>
    </div>

    <p class="text-body-small text-medium-emphasis px-4 pb-2">
      People whose connection status in the CRM is behind the requests you sent.
    </p>

    <template v-for="(suggestion, index) in visibleSuggestions" :key="suggestion.request.id">
      <v-divider v-if="index > 0" />

      <div class="d-flex align-start ga-3 px-4 py-3">
        <AppAvatar :src="suggestion.person.profileImageUrl" :alt="getName(suggestion)" size="sm" />

        <div class="flex-grow-1 details">
          <div class="text-body-medium font-weight-medium text-truncate">
            {{ getName(suggestion) }}
          </div>

          <div class="d-flex flex-wrap align-center ga-1 text-body-small">
            <span class="text-medium-emphasis">{{ formatConnectionStatus(suggestion.from) }}</span>
            <v-icon icon="mdi-arrow-right" size="14" aria-label="to" />
            <span class="font-weight-medium">{{ formatConnectionStatus(suggestion.to) }}</span>
          </div>

          <div class="text-body-small text-medium-emphasis">
            <template v-if="suggestion.request.acceptedAt">
              Seen as accepted {{ getRelativeTime(suggestion.request.acceptedAt) }}
            </template>
            <template v-else>Sent {{ getRelativeTime(suggestion.request.sentAt) }}</template>
          </div>

          <div v-if="suggestion.reason" class="d-flex align-center ga-1 text-body-small mt-1">
            <v-icon icon="mdi-alert-circle-outline" size="14" color="warning" />
            Not updated: {{ suggestion.reason }}
          </div>

          <div v-if="suggestion.isUpdating" class="d-flex align-center ga-2 text-body-small mt-2">
            <v-progress-circular indeterminate size="14" width="2" color="primary" />
            Updating…
          </div>

          <div v-else class="d-flex ga-1 mt-1 ml-n3">
            <v-btn
              size="small"
              variant="text"
              color="primary"
              :aria-label="`Update ${getName(suggestion)}`"
              @click="run(() => update([suggestion.request.id]))"
            >
              {{ suggestion.reason ? 'Try again' : 'Update' }}
            </v-btn>

            <v-btn
              size="small"
              variant="text"
              :aria-label="`Dismiss the update of ${getName(suggestion)}`"
              @click="dismissWithUndo(() => dismiss(suggestion.request.id), getName(suggestion))"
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
  </section>
</template>

<style scoped>
.details {
  min-width: 0;
}
</style>
