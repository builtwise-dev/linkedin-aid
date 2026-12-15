<script setup lang="ts">
import { computed, ref } from 'vue';
import type { ComponentPublicInstance } from 'vue';
import { useDraggable } from '@dnd-kit/vue';

const props = withDefaults(
  defineProps<{
    itemId: string;
    locked?: boolean;
  }>(),
  {
    locked: false,
  },
);

const draggableElement = ref<HTMLElement | ComponentPublicInstance | null>(null);

const { isDragging } = useDraggable({
  id: computed(() => `item:${props.itemId}`),
  data: computed(() => ({ itemId: props.itemId })),
  disabled: computed(() => props.locked),
  element: draggableElement,
});
</script>

<template>
  <v-card
    ref="draggableElement"
    class="board-card mb-3"
    :class="{
      'board-card--dragging': isDragging,
      'board-card--locked': locked,
    }"
    rounded="lg"
    elevation="0"
    border
  >
    <slot />
  </v-card>
</template>

<style scoped>
.board-card {
  background: rgb(var(--v-theme-surface));
  cursor: grab;
}

.board-card:active {
  cursor: grabbing;
}

.board-card--locked,
.board-card--locked:active {
  cursor: default;
}

.board-card--dragging {
  opacity: 0.45;
}
</style>
