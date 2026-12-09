<script lang="ts" setup>
interface Props {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
}

const props = withDefaults(defineProps<Props>(), {
  size: 'md',
});

const checked = defineModel<boolean>({ required: true });
</script>

<template>
  <label :class="['app-checkbox', `size-${size}`]">
    <input v-model="checked" type="checkbox" class="checkbox-input" />
    <div :class="['checkbox-box', { checked }]">
      <svg v-if="checked" viewBox="0 0 24 24" class="check-icon">
        <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" fill="currentColor" />
      </svg>
    </div>
    <span v-if="label || $slots.default" class="checkbox-label">
      <slot>{{ label }}</slot>
    </span>
  </label>
</template>

<style scoped>
.app-checkbox {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  user-select: none;
  padding: 4px 0;
  width: fit-content;
}

.checkbox-input {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}

.app-checkbox.size-sm {
  font-size: 0.8rem;
  gap: 8px;
}

.app-checkbox.size-md {
  font-size: 0.9rem;
  gap: 10px;
}

.app-checkbox.size-lg {
  font-size: 1rem;
  gap: 12px;
}

.checkbox-box {
  border: 2px solid #cbd5e1;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  background: white;
  flex-shrink: 0;
}

.size-sm .checkbox-box {
  width: var(--popup-checkbox-sm, 14px);
  height: var(--popup-checkbox-sm, 14px);
  border-width: 1.5px;
  border-radius: 3px;
}

.size-md .checkbox-box {
  width: var(--popup-checkbox-md, 18px);
  height: var(--popup-checkbox-md, 18px);
}

.size-lg .checkbox-box {
  width: var(--popup-checkbox-lg, 22px);
  height: var(--popup-checkbox-lg, 22px);
}

.checkbox-box.checked {
  background: #0a66c2;
  border-color: #0a66c2;
}

.checkbox-input:focus-visible + .checkbox-box {
  outline: 2px solid #0a66c2;
  outline-offset: 2px;
}

.check-icon {
  width: calc(var(--popup-checkbox-sm, 14px) * 0.7);
  height: calc(var(--popup-checkbox-sm, 14px) * 0.7);
  color: white;
}

.size-md .check-icon {
  width: calc(var(--popup-checkbox-md, 18px) * 0.7);
  height: calc(var(--popup-checkbox-md, 18px) * 0.7);
}

.size-lg .check-icon {
  width: calc(var(--popup-checkbox-lg, 22px) * 0.7);
  height: calc(var(--popup-checkbox-lg, 22px) * 0.7);
}

.checkbox-label {
  color: #334155;
  line-height: 1.2;
}

.app-checkbox:hover .checkbox-box {
  border-color: #0a66c2;
}
</style>
