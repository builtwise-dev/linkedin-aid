<script setup lang="ts">
defineProps<{
  /** Shown when the record has no image, or it cannot be loaded. */
  icon: string;
  image?: string | null;
}>();
</script>

<template>
  <!-- The record's name is always beside it, so the avatar itself is decorative. -->
  <v-avatar color="primary" variant="tonal" size="20" aria-hidden="true">
    <v-img v-if="image" :src="image" alt="" cover>
      <template #error>
        <v-icon :icon="icon" size="12" class="fallback-icon" />
      </template>
    </v-img>

    <v-icon v-else :icon="icon" size="12" />
  </v-avatar>
</template>

<style scoped>
.fallback-icon {
  position: absolute;
  inset: 0;
  margin: auto;
}
</style>
