<script setup lang="ts">
defineProps<{
  emoji: string;
}>();
</script>

<template>
  <!--
    A real v-icon, so lists and buttons size, space and align the emoji exactly as they do
    their icons. The emoji itself is drawn by the stylesheet.
  -->
  <v-icon class="emoji-icon" :data-emoji="emoji" />
</template>

<style scoped>
/* Emoji keep their own colors, so they skip the medium emphasis lists give icons. */
.v-icon.emoji-icon {
  opacity: 1;
}

.emoji-icon::before {
  content: attr(data-emoji);
  font-size: 0.75em;
  font-style: normal;
  line-height: 1;
}
</style>
