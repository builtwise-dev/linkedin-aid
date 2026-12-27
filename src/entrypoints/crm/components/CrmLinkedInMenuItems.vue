<script setup lang="ts">
import type { CrmLinkedInLinks } from '@/helpers/crm-linkedin-links-helper';

defineProps<{
  links: CrmLinkedInLinks;
}>();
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
    prepend-icon="mdi-compass-outline"
    title="Open in Sales Navigator"
    :href="links.salesNavigator ?? undefined"
    :disabled="!links.salesNavigator"
    target="_blank"
    rel="noopener noreferrer"
  />
</template>
