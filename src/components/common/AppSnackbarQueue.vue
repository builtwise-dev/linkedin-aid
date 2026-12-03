<script setup lang="ts">
import { useSnackbar } from '@/composables/useSnackbar';

const { queue } = useSnackbar();
</script>

<template>
  <v-snackbar-queue
    v-model="queue"
    :total-visible="5"
    closable
    location="bottom right"
    timeout="4500"
  >
    <template #actions="{ props }">
      <v-btn
        v-bind="props"
        class="px-3"
        density="comfortable"
        rounded="lg"
        text="Got it!"
        variant="tonal"
        @click.stop
      ></v-btn>
    </template>
  </v-snackbar-queue>
</template>
