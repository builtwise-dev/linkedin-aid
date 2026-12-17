<script setup lang="ts">
import { computed } from 'vue';
import type { CrmTag } from '@/types/crm/data';

const props = defineProps<{ tag: CrmTag }>();

const emit = defineEmits<{
  edit: [tag: CrmTag];
  delete: [tag: CrmTag];
}>();

const pluralize = (count: number, singular: string, plural: string) =>
  `${count} ${count === 1 ? singular : plural}`;

const counts = computed(() => [
  {
    key: 'people',
    icon: 'mdi-account-multiple-outline',
    value: props.tag.peopleCount,
    label: pluralize(props.tag.peopleCount, 'person', 'people'),
  },
  {
    key: 'companies',
    icon: 'mdi-domain',
    value: props.tag.companiesCount,
    label: pluralize(props.tag.companiesCount, 'company', 'companies'),
  },
  {
    key: 'deals',
    icon: 'mdi-handshake-outline',
    value: props.tag.dealsCount,
    label: pluralize(props.tag.dealsCount, 'deal', 'deals'),
  },
  {
    key: 'fields',
    icon: 'mdi-form-select',
    value: props.tag.fieldValuesCount,
    label: `${pluralize(props.tag.fieldValuesCount, 'record', 'records')} in custom tags fields`,
  },
]);
</script>

<template>
  <v-list-item :title="tag.name" :subtitle="tag.description ?? undefined">
    <template #prepend>
      <v-avatar :color="tag.color" size="14" class="mr-3" />
    </template>

    <template #append>
      <div class="d-flex align-center ga-1 mr-2">
        <v-tooltip v-for="count in counts" :key="count.key" :text="count.label" location="top">
          <template #activator="{ props: tooltipProps }">
            <v-chip
              v-bind="tooltipProps"
              size="small"
              variant="tonal"
              :prepend-icon="count.icon"
              :aria-label="count.label"
              :class="{ 'text-medium-emphasis': !count.value }"
            >
              {{ count.value }}
            </v-chip>
          </template>
        </v-tooltip>
      </div>

      <v-btn
        icon="mdi-pencil-outline"
        variant="text"
        size="small"
        :aria-label="`Edit ${tag.name}`"
        @click="emit('edit', tag)"
      />

      <v-btn
        icon="mdi-delete-outline"
        variant="text"
        size="small"
        :aria-label="`Delete ${tag.name}`"
        @click="emit('delete', tag)"
      />
    </template>
  </v-list-item>
</template>
