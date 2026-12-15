<script setup lang="ts">
import CrmBoard from '@/components/crm/board/CrmBoard.vue';
import CrmBoardColumn from '@/components/crm/board/CrmBoardColumn.vue';
import CrmDealCard from '@/components/crm/CrmDealCard.vue';
import type { Deal, DealStage } from '@/types/crm/deals';

const props = defineProps<{
  stages: DealStage[];
  deals: Deal[];
  busy: boolean;
}>();

const emit = defineEmits<{
  editDeal: [deal: Deal];
  deleteDeal: [deal: Deal];
  moveDeal: [deal: Deal, stageId: string];
}>();

function stageDeals(stageId: string) {
  return props.deals.filter((deal) => deal.stageId === stageId);
}

function dropDeal(dealId: string, stageId: string) {
  const deal = props.deals.find((item) => item.id === dealId);
  if (deal) emit('moveDeal', deal, stageId);
}
</script>

<template>
  <CrmBoard @move="dropDeal">
    <CrmBoardColumn
      v-for="stage in stages"
      :key="stage.id"
      :column-id="stage.id"
      :title="stage.name"
      :count="stageDeals(stage.id).length"
      empty-text="Drop a deal here"
    >
      <CrmDealCard
        v-for="deal in stageDeals(stage.id)"
        :key="deal.id"
        :deal="deal"
        :stages="stages"
        :disabled="busy"
        @edit="emit('editDeal', $event)"
        @delete="emit('deleteDeal', $event)"
        @move="(deal, stageId) => emit('moveDeal', deal, stageId)"
      />
    </CrmBoardColumn>
  </CrmBoard>
</template>
