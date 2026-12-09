<script setup lang="ts">
import { computed, useId } from 'vue';

interface Item {
  label: string;
  value: string;
  disabled?: boolean;
}

interface Props {
  label?: string;
  id?: string;
  compact?: boolean;
  row?: boolean;
  items?: Item[];
}

defineOptions({ inheritAttrs: false });

const props = defineProps<Props>();
const model = defineModel<string>({ required: true });
const generatedId = useId();
const selectId = computed(() => props.id || generatedId);
</script>

<template>
  <div class="app-select-field" :class="{ compact, row }">
    <label v-if="label" class="app-select-label" :for="selectId">{{ label }}</label>
    <div class="app-select-control">
      <select v-model="model" v-bind="$attrs" :id="selectId" class="app-select">
        <option
          v-if="items?.length"
          v-for="item in items"
          :key="item.value"
          :value="item.value"
          :disabled="item.disabled"
        >
          {{ item.label }}
        </option>
        <slot v-else />
      </select>
      <span class="app-select-chevron" aria-hidden="true" />
    </div>
  </div>
</template>

<style scoped>
.app-select-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.app-select-label {
  color: #475569;
  font-size: 0.8rem;
  font-weight: 600;
}

.row.app-select-field {
  flex: 1;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}

.row .app-select-label {
  flex: 0 0 auto;
}

.row .app-select-control {
  flex: 1;
}

.app-select-control {
  position: relative;
  min-width: 0;
}

.app-select {
  appearance: none;
  width: 100%;
  min-height: 32px;
  padding: 8px 36px 8px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #fff;
  color: #1e293b;
  font: inherit;
  line-height: 1.2;
  cursor: pointer;
  transition:
    border-color 120ms ease,
    box-shadow 120ms ease;
}

.app-select:hover:not(:disabled) {
  border-color: #94a3b8;
}

.app-select:focus-visible {
  border-color: #0a66c2;
  outline: none;
  box-shadow: 0 0 0 3px rgb(10 102 194 / 16%);
}

.app-select:disabled {
  background: #f1f5f9;
  color: #64748b;
  cursor: not-allowed;
}

.app-select-chevron {
  position: absolute;
  top: 50%;
  right: 13px;
  width: 8px;
  height: 8px;
  border-right: 1.5px solid #64748b;
  border-bottom: 1.5px solid #64748b;
  pointer-events: none;
  transform: translateY(-70%) rotate(45deg);
}

.compact .app-select-label {
  font-size: 0.75rem;
}

.compact .app-select {
  min-height: 34px;
  padding: 6px 32px 6px 9px;
  font-size: 0.85rem;
}

.compact .app-select-chevron {
  right: 11px;
}
</style>
