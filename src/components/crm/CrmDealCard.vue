<script setup lang="ts">
import CrmBoardCard from '@/components/crm/board/CrmBoardCard.vue';
import type { Deal, DealPerson, DealStage } from '@/types/crm/deals';

defineProps<{
  deal: Deal;
  stages: DealStage[];
  disabled: boolean;
}>();

const emit = defineEmits<{
  edit: [deal: Deal];
  delete: [deal: Deal];
  move: [deal: Deal, stageId: string];
}>();

function personName(person: DealPerson) {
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
  <CrmBoardCard :item-id="deal.id">
    <v-card-text class="pa-3">
      <div class="d-flex align-start justify-space-between ga-2">
        <v-btn
          variant="text"
          size="small"
          height="auto"
          class="deal-title text-none"
          :aria-label="`Edit ${deal.title}`"
          @click="emit('edit', deal)"
        >
          {{ deal.title }}
        </v-btn>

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
      <div class="text-body-medium mt-2">
        <v-icon icon="mdi-domain" size="small" class="mr-1" />
        {{ deal.company.name }}
      </div>
      <div class="text-body-medium mt-2">{{ formatAmount(deal) }}</div>
      <div v-if="deal.people.length" class="text-body-small text-medium-emphasis mt-2">
        <v-icon icon="mdi-account-multiple-outline" size="small" class="mr-1" />
        {{ deal.people.map(({ person }) => personName(person)).join(', ') }}
      </div>
      <div v-if="deal.expectedCloseAt" class="text-body-small text-medium-emphasis mt-2">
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
  </CrmBoardCard>
</template>

<style scoped>
/* Long titles wrap, and the text lines up with the rest of the card. */
.deal-title {
  min-width: 0;
  justify-content: flex-start;
  margin: -4px 0 0 -8px;
  padding: 4px 8px;
  font-size: 0.875rem;
  font-weight: 600;
  letter-spacing: normal;
  line-height: 1.35;
  text-align: left;
}

.deal-title :deep(.v-btn__content) {
  white-space: normal;
  overflow-wrap: anywhere;
}
</style>
