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
</template>

<style scoped>
.deal-board {
  display: grid;
  grid-auto-columns: minmax(255px, 1fr);
  grid-auto-flow: column;
  gap: 14px;
  overflow-x: auto;
  align-items: start;
  padding-bottom: 12px;
  flex-grow: 1;
}
</style>
