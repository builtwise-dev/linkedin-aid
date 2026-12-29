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
    ? `Missing ${listFormat.format(props.missing)}. Open the page, then click Update in the extension popup to add them.`
    : '',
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

  <v-tooltip :text="suggestion" :disabled="!suggestion" location="start" max-width="280">
    <template #activator="{ props: tooltipProps }">
      <v-list-item
        v-bind="tooltipProps"
        prepend-icon="mdi-compass-outline"
        title="Open in Sales Navigator"
        :href="links.salesNavigator ?? undefined"
        :disabled="!links.salesNavigator"
        target="_blank"
        rel="noopener noreferrer"
      >
        <template v-if="suggestion" #append>
          <!-- The wrapper avoids the wide gap that lists put before a badge. -->
          <div class="d-flex align-center ml-2">
            <v-badge dot inline color="primary" />
          </div>
        </template>
      </v-list-item>
    </template>
  </v-tooltip>
</template>
