<script setup lang="ts">
import { computed, ref, watch } from 'vue';

interface Props {
  /** Whether the slot has anything to show. */
  hasNotifications?: boolean;
  /** Dismissed notifications, listed in the `dismissed` slot. */
  dismissedCount?: number;
}
const props = withDefaults(defineProps<Props>(), { dismissedCount: 0 });

const open = defineModel<boolean>({ required: true });

const wantsDismissed = ref(false);
const showsDismissed = computed(() => wantsDismissed.value && props.dismissedCount > 0);

// Start with the notifications again after the last one is restored or the drawer was closed.
watch([() => props.dismissedCount, open], ([count, isOpen]) => {
  if (!count || !isOpen) wantsDismissed.value = false;
});
</script>

<template>
  <v-navigation-drawer v-model="open" location="right" temporary width="360" color="surface">
    <template #prepend>
      <v-toolbar flat density="comfortable">
        <v-btn
          v-if="showsDismissed"
          icon="mdi-arrow-left"
          aria-label="Back to notifications"
          @click="wantsDismissed = false"
        />
        <v-toolbar-title>{{ showsDismissed ? 'Dismissed' : 'Notifications' }}</v-toolbar-title>
        <v-btn icon="mdi-close" aria-label="Close notifications" @click="open = false" />
      </v-toolbar>
      <v-divider />
    </template>

    <slot v-if="showsDismissed" name="dismissed" />

    <slot v-else-if="hasNotifications" />

    <div v-else class="d-flex flex-column align-center justify-center fill-height px-6 text-center">
      <v-avatar color="surface-variant" size="56" class="mb-4">
        <v-icon icon="mdi-bell-outline" size="28" />
      </v-avatar>
      <div class="text-title-medium font-weight-medium">You’re all caught up</div>
      <div class="text-body-medium text-medium-emphasis mt-1">
        New notifications will show up here.
      </div>
    </div>

    <template v-if="dismissedCount > 0 && !showsDismissed" #append>
      <v-divider />
      <v-btn
        block
        variant="text"
        rounded="0"
        size="large"
        prepend-icon="mdi-archive-outline"
        @click="wantsDismissed = true"
      >
        Dismissed ({{ dismissedCount }})
      </v-btn>
    </template>
  </v-navigation-drawer>
</template>
