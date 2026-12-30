<script setup lang="ts">
interface Props {
  /** Whether the slot has anything to show. */
  hasNotifications?: boolean;
}
defineProps<Props>();

const open = defineModel<boolean>({ required: true });
</script>

<template>
  <v-navigation-drawer v-model="open" location="right" temporary width="360" color="surface">
    <template #prepend>
      <v-toolbar flat density="comfortable">
        <v-toolbar-title>Notifications</v-toolbar-title>
        <v-btn icon="mdi-close" aria-label="Close notifications" @click="open = false" />
      </v-toolbar>
      <v-divider />
    </template>

    <slot v-if="hasNotifications" />

    <div v-else class="d-flex flex-column align-center justify-center fill-height px-6 text-center">
      <v-avatar color="surface-variant" size="56" class="mb-4">
        <v-icon icon="mdi-bell-outline" size="28" />
      </v-avatar>
      <div class="text-title-medium font-weight-medium">You’re all caught up</div>
      <div class="text-body-medium text-medium-emphasis mt-1">
        New notifications will show up here.
      </div>
    </div>
  </v-navigation-drawer>
</template>
