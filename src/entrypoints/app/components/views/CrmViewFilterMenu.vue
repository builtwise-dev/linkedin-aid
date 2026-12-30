<script setup lang="ts">
import { computed } from 'vue';
import CrmDateInput from '@/components/crm/CrmDateInput.vue';
import CrmDateRangeInput from '@/components/crm/CrmDateRangeInput.vue';
import {
  createDateRange,
  createFilterRule,
  fieldKind,
  fieldOptions,
  isFilterRuleComplete,
  operatorNeedsValue,
  operatorsFor,
  parseDateRange,
  type CrmFilterConjunction,
  type CrmFilterOperator,
  type CrmFilterRule,
  type CrmViewField,
} from '@/composables/crm/crmViewQuery';
import { getCrmFieldTypeOption } from '@/constants/crm-field-types';

const props = defineProps<{
  fields: CrmViewField[];
}>();

const filters = defineModel<CrmFilterRule[]>('filters', { required: true });

const conjunction = defineModel<CrmFilterConjunction>('conjunction', { required: true });

// Lets the table's column menus open this menu after adding a rule.
const open = defineModel<boolean>('open', { default: false });

const conjunctionItems = [
  { title: 'And', value: 'and' },
  { title: 'Or', value: 'or' },
];

const booleanItems = [
  { title: 'Checked', value: 'true' },
  { title: 'Unchecked', value: 'false' },
];

const fieldItems = computed(() =>
  props.fields.map((field) => ({
    title: field.label,
    value: field.key,
    icon: getCrmFieldTypeOption(field.type).icon,
  })),
);

const activeCount = computed(() => filters.value.filter(isFilterRuleComplete).length);

function fieldFor(key: string) {
  return props.fields.find((field) => field.key === key);
}

function fieldIconFor(key: string) {
  const field = fieldFor(key);

  return field ? getCrmFieldTypeOption(field.type).icon : undefined;
}

function updateRule(id: string, patch: Partial<CrmFilterRule>) {
  filters.value = filters.value.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule));
}

function changeField(rule: CrmFilterRule, key: string) {
  const operators = operatorsFor(fieldFor(key));
  const keepsOperator = operators.some((operator) => operator.value === rule.operator);

  updateRule(rule.id, {
    field: key,
    operator: keepsOperator ? rule.operator : operators[0].value,
    value: fieldKind(fieldFor(key)) === fieldKind(fieldFor(rule.field)) ? rule.value : '',
  });
}

/** The rule's value for another operator, keeping the chosen day when a range starts or ends. */
function valueForOperator(rule: CrmFilterRule, operator: CrmFilterOperator) {
  if (!operatorNeedsValue(operator)) return '';
  if (operator === rule.operator || !rule.value) return rule.value;

  if (operator === 'between') return createDateRange(rule.value, rule.value);
  if (rule.operator === 'between') return parseDateRange(rule.value)?.[0] ?? '';

  return rule.value;
}

function changeOperator(rule: CrmFilterRule, operator: CrmFilterOperator) {
  updateRule(rule.id, { operator, value: valueForOperator(rule, operator) });
}

function addRule() {
  const field = props.fields[0];
  if (!field) return;

  filters.value = [...filters.value, createFilterRule(field)];
}

function removeRule(id: string) {
  filters.value = filters.value.filter((rule) => rule.id !== id);
}

function clearRules() {
  filters.value = [];
}
</script>

<template>
  <v-menu v-model="open" location="bottom start" :close-on-content-click="false">
    <template #activator="{ props: menuProps }">
      <v-btn
        v-bind="menuProps"
        :variant="activeCount ? 'tonal' : 'text'"
        :color="activeCount ? 'primary' : undefined"
        prepend-icon="mdi-filter-variant"
        class="text-none"
      >
        Filter
        <v-chip v-if="activeCount" size="x-small" color="primary" variant="flat" class="ml-2">
          {{ activeCount }}
        </v-chip>
      </v-btn>
    </template>

    <v-card min-width="640" max-width="760">
      <v-card-item>
        <v-card-title class="text-title-medium">Filters</v-card-title>
      </v-card-item>

      <v-card-text class="pt-0">
        <div v-if="!filters.length" class="text-body-medium text-medium-emphasis py-2">
          No filters applied. Add a filter to narrow the records in this view.
        </div>

        <div v-for="(rule, index) in filters" :key="rule.id" class="filter-row">
          <div class="filter-conjunction">
            <span v-if="index === 0" class="text-body-medium text-medium-emphasis">Where</span>

            <v-select
              v-else-if="index === 1"
              v-model="conjunction"
              :items="conjunctionItems"
              aria-label="Combine filters with"
              density="compact"
              variant="outlined"
              hide-details
            />

            <span v-else class="text-body-medium text-medium-emphasis">
              {{ conjunction === 'and' ? 'And' : 'Or' }}
            </span>
          </div>

          <v-autocomplete
            :model-value="rule.field"
            :items="fieldItems"
            :prepend-inner-icon="fieldIconFor(rule.field)"
            aria-label="Field"
            density="compact"
            variant="outlined"
            hide-details
            auto-select-first
            class="filter-field"
            @update:model-value="changeField(rule, String($event))"
          >
            <template #item="{ props: itemProps, item }">
              <v-list-item v-bind="itemProps" :prepend-icon="item.icon" />
            </template>
          </v-autocomplete>

          <v-select
            :model-value="rule.operator"
            :items="operatorsFor(fieldFor(rule.field))"
            aria-label="Condition"
            density="compact"
            variant="outlined"
            hide-details
            class="filter-operator"
            @update:model-value="changeOperator(rule, $event as CrmFilterOperator)"
          />

          <div class="filter-value">
            <template v-if="operatorNeedsValue(rule.operator)">
              <v-select
                v-if="fieldKind(fieldFor(rule.field)) === 'select'"
                :model-value="rule.value || null"
                :items="fieldOptions(fieldFor(rule.field))"
                aria-label="Value"
                placeholder="Select an option"
                density="compact"
                variant="outlined"
                hide-details
                @update:model-value="updateRule(rule.id, { value: String($event ?? '') })"
              />

              <v-select
                v-else-if="fieldKind(fieldFor(rule.field)) === 'boolean'"
                :model-value="rule.value || 'true'"
                :items="booleanItems"
                aria-label="Value"
                density="compact"
                variant="outlined"
                hide-details
                @update:model-value="updateRule(rule.id, { value: String($event) })"
              />

              <CrmDateRangeInput
                v-else-if="rule.operator === 'between'"
                :model-value="rule.value"
                aria-label="Date range"
                density="compact"
                hide-details
                @update:model-value="updateRule(rule.id, { value: $event })"
              />

              <CrmDateInput
                v-else-if="fieldKind(fieldFor(rule.field)) === 'date'"
                :model-value="rule.value"
                aria-label="Value"
                density="compact"
                hide-details
                @update:model-value="updateRule(rule.id, { value: $event })"
              />

              <v-text-field
                v-else
                :model-value="rule.value"
                :type="fieldKind(fieldFor(rule.field)) === 'number' ? 'number' : 'text'"
                aria-label="Value"
                placeholder="Enter a value"
                density="compact"
                variant="outlined"
                hide-details
                @update:model-value="updateRule(rule.id, { value: String($event ?? '') })"
              />
            </template>
          </div>

          <v-btn
            icon="mdi-close"
            variant="text"
            size="small"
            aria-label="Remove filter"
            @click="removeRule(rule.id)"
          />
        </div>
      </v-card-text>

      <v-divider />

      <v-card-actions>
        <v-btn
          prepend-icon="mdi-plus"
          variant="text"
          class="text-none"
          :disabled="!fields.length"
          @click="addRule"
        >
          Add filter
        </v-btn>

        <v-spacer />

        <v-btn
          v-if="filters.length"
          variant="text"
          color="error"
          class="text-none"
          @click="clearRules"
        >
          Clear all
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-menu>
</template>

<style scoped>
.filter-row {
  display: grid;
  grid-template-columns: 84px minmax(150px, 1.2fr) minmax(130px, 1fr) minmax(250px, 1.6fr) auto;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.filter-conjunction {
  display: flex;
  align-items: center;
  min-height: 40px;
}
</style>
