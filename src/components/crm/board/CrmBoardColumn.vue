<script setup lang="ts">
import { computed, ref } from 'vue';
import { useDroppable } from '@dnd-kit/vue';

const props = withDefaults(
  defineProps<{
    columnId: string;
    title: string;
    count: number;
    emptyText?: string;
    disabled?: boolean;
  }>(),
  {
    emptyText: 'Drop a card here',
    disabled: false,
  },
);

const columnElement = ref<HTMLElement | null>(null);

const { isDropTarget } = useDroppable({
  id: computed(() => `column:${props.columnId}`),
  data: computed(() => ({ columnId: props.columnId })),
  disabled: computed(() => props.disabled),
  element: columnElement,
});
</script>

<template>
  <section
    ref="columnElement"
    class="board-column"
    :class="{ 'board-column--drop-target': isDropTarget }"
  >
    <header class="d-flex align-center justify-space-between ga-2 pa-3">
      <span class="font-weight-medium text-truncate">{{ title }}</span>

      <v-chip size="x-small" variant="tonal">{{ count }}</v-chip>
    </header>

    <div class="board-column-body">
      <slot />

      <div v-if="!count" class="empty-column">{{ emptyText }}</div>
    </div>
  </section>
</template>

<style scoped>
.board-column {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 300px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 14px;
  background: rgba(var(--v-theme-surface-light), 0.55);
  transition:
    border-color 120ms ease,
    background-color 120ms ease;
}

.board-column--drop-target {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.07);
}

.board-column-body {
  flex: 1 1 0;
  min-height: 245px;
  overflow-y: auto;
  padding: 0 10px 10px;
}

.empty-column {
  border: 1px dashed rgba(var(--v-border-color), 0.6);
  border-radius: 10px;
  padding: 18px 8px;
  text-align: center;
  color: rgba(var(--v-theme-on-surface), 0.55);
  font-size: 0.8rem;
}
</style>
