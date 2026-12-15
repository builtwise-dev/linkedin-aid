<script setup lang="ts">
import { DragDropProvider, type DragEndEvent } from '@dnd-kit/vue';

const emit = defineEmits<{
  move: [itemId: string, columnId: string];
}>();

function handleDragEnd(event: DragEndEvent) {
  if (event.canceled) return;

  const itemId = event.operation.source?.data?.itemId;
  const columnId = event.operation.target?.data?.columnId;

  if (typeof itemId === 'string' && typeof columnId === 'string') emit('move', itemId, columnId);
}
</script>

<template>
  <div class="board-frame">
    <DragDropProvider @drag-end="handleDragEnd">
      <div class="board">
        <slot />
      </div>
    </DragDropProvider>
  </div>
</template>

<style scoped>
.board-frame {
  display: flex;
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
}

.board {
  display: grid;
  grid-auto-columns: minmax(255px, 1fr);
  grid-auto-flow: column;
  gap: 14px;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow-x: auto;
  padding-bottom: 12px;
  align-items: stretch;
}
</style>
