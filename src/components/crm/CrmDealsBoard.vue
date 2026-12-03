<script setup lang="ts">
import { DragDropProvider, type DragEndEvent } from '@dnd-kit/vue';
import CrmDealColumn from '@/components/crm/CrmDealColumn.vue';
import type { Deal, DealStage } from '@/types/crm/deals';

defineProps<{
  stages: DealStage[];
  deals: Deal[];
  busy: boolean;
}>();

const emit = defineEmits<{
  dragEnd: [event: DragEndEvent];
  editDeal: [deal: Deal];
  deleteDeal: [deal: Deal];
  moveDeal: [deal: Deal, stageId: string];
}>();
</script>

<template>
  <div class="deal-board-frame">
    <DragDropProvider @drag-end="emit('dragEnd', $event)">
      <div class="deal-board">
        <CrmDealColumn
          v-for="stage in stages"
          :key="stage.id"
          :stage="stage"
          :deals="deals.filter((deal) => deal.stageId === stage.id)"
          :stages="stages"
          :disabled="busy"
          @edit="emit('editDeal', $event)"
          @delete="emit('deleteDeal', $event)"
          @move="(deal, stageId) => emit('moveDeal', deal, stageId)"
        />
      </div>
    </DragDropProvider>
  </div>
</template>

<style scoped>
.deal-board-frame {
  display: flex;
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
}

.deal-board {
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
