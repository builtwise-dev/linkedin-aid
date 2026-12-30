<script setup lang="ts">
import { useSnackbar } from '@/composables/useSnackbar';

const { queue } = useSnackbar();

const undoOf = (item: string | object) =>
  typeof item === 'object' && 'onUndo' in item ? (item.onUndo as () => void) : undefined;
</script>

<template>
  <v-snackbar-queue
    v-model="queue"
    :total-visible="5"
    closable
    location="bottom right"
    timeout="4500"
  >
    <template #actions="{ item, props }">
      <v-btn
        v-bind="props"
        class="px-3"
        density="comfortable"
        rounded="lg"
        :text="undoOf(item) ? 'Undo' : 'Got it!'"
        variant="tonal"
        @click.stop="undoOf(item)?.()"
      ></v-btn>
    </template>
  </v-snackbar-queue>
</template>
