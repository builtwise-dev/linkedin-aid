<script setup lang="ts">
import { computed, ref } from 'vue';
import type { ComponentPublicInstance } from 'vue';
import { useDraggable } from '@dnd-kit/vue';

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
  deal: Deal;
  stages: Stage[];
  disabled: boolean;
}>();

const emit = defineEmits<{
  edit: [deal: Deal];
  delete: [deal: Deal];
  move: [deal: Deal, stageId: string];
}>();

const draggableElement = ref<HTMLElement | ComponentPublicInstance | null>(null);
const { isDragging } = useDraggable({
  id: computed(() => props.deal.id),
  data: computed(() => ({ dealId: props.deal.id })),
  element: draggableElement,
});

function personName(person: Person) {
  return [person.firstName, person.lastName].filter(Boolean).join(' ') || 'Unnamed person';
}

function formatAmount(deal: Deal) {
  if (deal.amount == null) return 'Amount not set';
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: deal.currency }).format(
    Number(deal.amount),
  );
}
</script>

<template>
  <v-card
    ref="draggableElement"
    class="deal-card mb-3"
    :class="{ 'deal-card--dragging': isDragging }"
    rounded="lg"
    elevation="0"
    border
  >
    <v-card-text class="pa-3">
      <div class="d-flex align-start justify-space-between ga-2">
        <button class="deal-title text-left" @click="emit('edit', deal)">{{ deal.title }}</button>
        <v-menu>
          <template #activator="{ props: menuProps }">
            <v-btn
              v-bind="menuProps"
              icon="mdi-dots-horizontal"
              size="x-small"
              variant="text"
              aria-label="Deal actions"
            />
          </template>
          <v-list density="compact">
            <v-list-item title="Edit deal" prepend-icon="mdi-pencil" @click="emit('edit', deal)" />
            <v-list-item
              title="Delete deal"
              prepend-icon="mdi-delete-outline"
              @click="emit('delete', deal)"
            />
          </v-list>
        </v-menu>
      </div>
      <div class="text-body-2 mt-2">
        <v-icon icon="mdi-domain" size="small" class="mr-1" />
        {{ deal.company.name }}
      </div>
      <div class="text-body-2 mt-2">{{ formatAmount(deal) }}</div>
      <div v-if="deal.people.length" class="text-caption text-medium-emphasis mt-2">
        <v-icon icon="mdi-account-multiple-outline" size="small" class="mr-1" />
        {{ deal.people.map(({ person }) => personName(person)).join(', ') }}
      </div>
      <div v-if="deal.expectedCloseAt" class="text-caption text-medium-emphasis mt-2">
        Expected {{ new Date(deal.expectedCloseAt).toLocaleDateString() }}
      </div>
      <v-select
        :model-value="deal.stageId"
        :items="stages"
        item-title="name"
        item-value="id"
        label="Move to stage"
        density="compact"
        variant="plain"
        hide-details
        class="mt-2"
        :disabled="disabled"
        @update:model-value="emit('move', deal, $event)"
      />
    </v-card-text>
  </v-card>
</template>

<style scoped>
.deal-card {
  background: rgb(var(--v-theme-surface));
  cursor: grab;
}
.deal-card:active {
  cursor: grabbing;
}
.deal-card--dragging {
  opacity: 0.45;
}
.deal-title {
  color: rgb(var(--v-theme-on-surface));
  font-weight: 600;
  line-height: 1.35;
}
</style>
