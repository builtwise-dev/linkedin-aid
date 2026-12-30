<script setup lang="ts">
import { computed } from 'vue';
import { createRuleId, type CrmSortRule, type CrmViewField } from '@/composables/crm/crmViewQuery';
import { getCrmFieldTypeOption } from '@/constants/crm-field-types';

const props = defineProps<{
  fields: CrmViewField[];
}>();

const sorts = defineModel<CrmSortRule[]>('sorts', { required: true });

const activeCount = computed(() => sorts.value.filter((rule) => rule.field).length);

const unusedFields = computed(() =>
  props.fields.filter((field) => !sorts.value.some((rule) => rule.field === field.key)),
);

function fieldItemsFor(rule: CrmSortRule) {
  return props.fields
    .filter(
      (field) =>
        field.key === rule.field || !sorts.value.some((other) => other.field === field.key),
    )
    .map((field) => ({
      title: field.label,
      value: field.key,
      icon: getCrmFieldTypeOption(field.type).icon,
    }));
}

function fieldIconFor(key: string) {
  const field = props.fields.find((item) => item.key === key);

  return field ? getCrmFieldTypeOption(field.type).icon : undefined;
}

function updateRule(id: string, patch: Partial<CrmSortRule>) {
  sorts.value = sorts.value.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule));
}

function addRule(fieldKey: string) {
  sorts.value = [...sorts.value, { id: createRuleId(), field: fieldKey, direction: 'asc' }];
}

function removeRule(id: string) {
  sorts.value = sorts.value.filter((rule) => rule.id !== id);
}

function moveRule(index: number, offset: number) {
  const target = index + offset;
  if (target < 0 || target >= sorts.value.length) return;

  const next = [...sorts.value];
  [next[index], next[target]] = [next[target], next[index]];
  sorts.value = next;
}
</script>

<template>
  <v-menu location="bottom start" :close-on-content-click="false">
    <template #activator="{ props: menuProps }">
      <v-btn
        v-bind="menuProps"
        :variant="activeCount ? 'tonal' : 'text'"
        :color="activeCount ? 'primary' : undefined"
        prepend-icon="mdi-sort"
        class="text-none"
      >
        Sort
        <v-chip v-if="activeCount" size="x-small" color="primary" variant="flat" class="ml-2">
          {{ activeCount }}
        </v-chip>
      </v-btn>
    </template>

    <v-card min-width="480" max-width="560">
      <v-card-item>
        <v-card-title class="text-title-medium">Sort</v-card-title>

        <v-card-subtitle v-if="sorts.length > 1">
          Records are sorted by the first rule, then by the next ones to break ties.
        </v-card-subtitle>
      </v-card-item>

      <v-card-text class="pt-0">
        <div v-if="!sorts.length" class="text-body-medium text-medium-emphasis py-2">
          No sorting applied. Records keep their original order.
        </div>

        <div v-for="(rule, index) in sorts" :key="rule.id" class="sort-row">
          <span class="text-body-medium text-medium-emphasis">
            {{ index === 0 ? 'Sort by' : 'then by' }}
          </span>

          <v-autocomplete
            :model-value="rule.field"
            :items="fieldItemsFor(rule)"
            :prepend-inner-icon="fieldIconFor(rule.field)"
            aria-label="Field"
            density="compact"
            variant="outlined"
            hide-details
            auto-select-first
            @update:model-value="updateRule(rule.id, { field: String($event) })"
          >
            <template #item="{ props: itemProps, item }">
              <v-list-item v-bind="itemProps" :prepend-icon="item.icon" />
            </template>
          </v-autocomplete>

          <v-btn-toggle
            :model-value="rule.direction"
            mandatory
            divided
            density="compact"
            variant="outlined"
            color="primary"
            @update:model-value="updateRule(rule.id, { direction: $event })"
          >
            <v-btn value="asc" class="text-none" prepend-icon="mdi-sort-ascending">Asc</v-btn>
            <v-btn value="desc" class="text-none" prepend-icon="mdi-sort-descending">Desc</v-btn>
          </v-btn-toggle>

          <div class="d-flex">
            <v-btn
              icon="mdi-chevron-up"
              variant="text"
              size="small"
              density="comfortable"
              aria-label="Move sort up"
              :disabled="index === 0"
              @click="moveRule(index, -1)"
            />

            <v-btn
              icon="mdi-chevron-down"
              variant="text"
              size="small"
              density="comfortable"
              aria-label="Move sort down"
              :disabled="index === sorts.length - 1"
              @click="moveRule(index, 1)"
            />

            <v-btn
              icon="mdi-close"
              variant="text"
              size="small"
              density="comfortable"
              aria-label="Remove sort"
              @click="removeRule(rule.id)"
            />
          </div>
        </div>
      </v-card-text>

      <v-divider />

      <v-card-actions>
        <v-menu location="bottom start">
          <template #activator="{ props: addProps }">
            <v-btn
              v-bind="addProps"
              prepend-icon="mdi-plus"
              variant="text"
              class="text-none"
              :disabled="!unusedFields.length"
            >
              Add sort
            </v-btn>
          </template>

          <v-list density="compact" max-height="320">
            <v-list-item
              v-for="field in unusedFields"
              :key="field.key"
              :title="field.label"
              :prepend-icon="getCrmFieldTypeOption(field.type).icon"
              @click="addRule(field.key)"
            />
          </v-list>
        </v-menu>

        <v-spacer />

        <v-btn
          v-if="sorts.length"
          variant="text"
          color="error"
          class="text-none"
          @click="sorts = []"
        >
          Clear all
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-menu>
</template>

<style scoped>
.sort-row {
  display: grid;
  grid-template-columns: 64px minmax(160px, 1fr) auto auto;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
</style>
