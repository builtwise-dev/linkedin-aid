<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  /** Names of the missing info, such as "headline". */
  missing: string[];
  /** The record's Sales Navigator page; without one there is nothing to suggest. */
  href: string | null;
}>();

const listFormat = new Intl.ListFormat('en', { type: 'conjunction' });

// Opening the page only captures it; the member applies the changes in the popup.
const text = computed(
  () =>
    `Missing ${listFormat.format(props.missing)}. Open in Sales Navigator, then click Update in the extension popup.`,
);
</script>

<template>
  <v-tooltip v-if="href && missing.length" :text="text" location="top" max-width="280">
    <template #activator="{ props: tooltipProps }">
      <v-btn
        v-bind="tooltipProps"
        :href="href"
        :aria-label="text"
        target="_blank"
        rel="noopener noreferrer"
        icon="mdi-compass-outline"
        color="info"
        variant="text"
        size="x-small"
      />
    </template>
  </v-tooltip>
</template>
