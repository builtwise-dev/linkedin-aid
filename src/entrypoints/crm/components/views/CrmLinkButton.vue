<script setup lang="ts">
import { computed } from 'vue';
import { getUrlLabel } from '@/helpers/url-helpers';

const props = defineProps<{
  href: string;
  /** The address as stored, shown shortened. */
  url: string;
}>();

const label = computed(() => getUrlLabel(props.url));
</script>

<template>
  <v-btn
    :href="href"
    :title="url"
    :aria-label="`Open ${label} in a new tab`"
    target="_blank"
    rel="noopener noreferrer"
    color="primary"
    variant="tonal"
    size="small"
    append-icon="mdi-open-in-new"
    class="link-button text-none"
  >
    <span class="link-label">{{ label }}</span>
  </v-btn>
</template>

<style scoped>
.link-button {
  letter-spacing: normal;
}

.link-label {
  display: inline-block;
  max-width: 240px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
