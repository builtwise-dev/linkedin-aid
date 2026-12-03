<script setup lang="ts">
import { computed, ref } from 'vue';
import { useDroppable } from '@dnd-kit/vue';
import CrmDealCard from '@/components/crm/CrmDealCard.vue';

interface Stage {
  id: string;
  name: string;
  position: number;
  category: string;
}
interface Person {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
}
interface Deal {
  id: string;
  title: string;
  description?: string | null;
  amount?: string | null;
  currency: string;
  expectedCloseAt?: string | null;
  closedAt?: string | null;
  companyId: string;
  pipelineId: string;
  stageId: string;
  company: { id: string; name: string };
  stage: Stage;
  people: { personId: string; person: Person }[];
  updatedAt: string;
}

const props = defineProps<{
  stage: Stage;
  deals: Deal[];
  stages: Stage[];
  disabled: boolean;
}>();

const emit = defineEmits<{
  edit: [deal: Deal];
  delete: [deal: Deal];
  move: [deal: Deal, stageId: string];
}>();

const columnElement = ref<HTMLElement | null>(null);
const { isDropTarget } = useDroppable({
  id: computed(() => props.stage.id),
  data: computed(() => ({ stageId: props.stage.id })),
  element: columnElement,
});
</script>

<template>
  <section
    ref="columnElement"
    class="deal-column"
    :class="{ 'deal-column--drop-target': isDropTarget }"
  >
    <header class="d-flex align-center justify-space-between pa-3">
      <span class="font-weight-medium">{{ stage.name }}</span>
      <v-chip size="x-small" variant="tonal">{{ deals.length }}</v-chip>
    </header>
    <div class="deal-column-body">
      <CrmDealCard
        v-for="deal in deals"
        :key="deal.id"
        :deal="deal"
        :stages="stages"
        :disabled="disabled"
        @edit="emit('edit', $event)"
        @delete="emit('delete', $event)"
        @move="(deal, targetStageId) => emit('move', deal, targetStageId)"
      />
      <div v-if="!deals.length" class="empty-stage">Drop a deal here</div>
    </div>
  </section>
</template>

<style scoped>
.deal-column {
  height: 100%;
  min-height: 300px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 14px;
  background: rgba(var(--v-theme-surface), 0.55);
  transition:
    border-color 120ms ease,
    background-color 120ms ease;
}
.deal-column--drop-target {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.07);
}
.deal-column-body {
  padding: 0 10px 10px;
  min-height: 245px;
}
.empty-stage {
  border: 1px dashed rgba(var(--v-border-color), 0.6);
  border-radius: 10px;
  padding: 18px 8px;
  text-align: center;
  color: rgba(var(--v-theme-on-surface), 0.55);
  font-size: 0.8rem;
}
</style>
