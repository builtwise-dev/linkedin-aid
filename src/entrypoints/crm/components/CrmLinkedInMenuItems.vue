<script setup lang="ts">
import { computed } from 'vue';
import type { CrmLinkedInLinks } from '@/helpers/crm-linkedin-links-helper';

const props = defineProps<{
  links: CrmLinkedInLinks;
  /** Names of the info the Sales Navigator page would add, such as "headline". */
  missing: string[];
}>();

const listFormat = new Intl.ListFormat('en', { type: 'conjunction' });

// Opening the page only captures it; the member applies the changes in the popup.
const suggestion = computed(() =>
  props.missing.length
    ? `Missing ${listFormat.format(props.missing)}. Open, then click Update in the extension popup.`
    : undefined,
);
</script>

<template>
  <v-list-item
    prepend-icon="mdi-linkedin"
    title="Open on LinkedIn"
    :href="links.linkedin ?? undefined"
    :disabled="!links.linkedin"
    target="_blank"
    rel="noopener noreferrer"
  />

  <v-list-item
    title="Open in Sales Navigator"
    :lines="suggestion ? 'three' : 'one'"
    :href="links.salesNavigator ?? undefined"
    :disabled="!links.salesNavigator"
    target="_blank"
    rel="noopener noreferrer"
    max-width="300"
  >
    <template #prepend>
      <v-badge :model-value="!!suggestion" dot color="primary">
        <v-icon icon="mdi-compass-outline" />
      </v-badge>
    </template>

    <!-- The same color as the dots, which it explains. -->
    <v-list-item-subtitle v-if="suggestion" class="text-primary opacity-100">
      {{ suggestion }}
    </v-list-item-subtitle>
  </v-list-item>
</template>
