<script setup lang="ts">
defineProps<{
  fieldLabel: string;
}>();

defineEmits<{
  reset: [];
}>();
</script>

<template>
  <v-tooltip text="Edited by hand. Reset to LinkedIn" location="top">
    <template #activator="{ props: tooltipProps }">
      <!-- Sits inside selects and checkbox labels, which must not react to it. -->
      <v-btn
        v-bind="tooltipProps"
        icon="mdi-restore"
        variant="text"
        size="x-small"
        :aria-label="`Reset ${fieldLabel} to LinkedIn`"
        @mousedown.stop
        @keydown.stop
        @click.stop.prevent="$emit('reset')"
      />
    </template>
  </v-tooltip>
</template>
