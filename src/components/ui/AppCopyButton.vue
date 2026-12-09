<script lang="ts" setup>
import IconCopy from '@/components/icons/IconCopy.vue';

interface Props {
  label?: string;
  primary?: boolean;
  disabled?: boolean;
  copied?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  label: 'Copy info',
  primary: false,
  disabled: false,
  copied: false,
});

const emit = defineEmits(['click']);

const handleClick = () => {
  if (props.disabled || props.copied) return;
  emit('click');
};
</script>

<template>
  <button
    type="button"
    :class="['app-copy-button', { _primary: primary, _success: copied }]"
    :disabled="disabled"
    :aria-disabled="disabled || copied"
    @click="handleClick"
  >
    <svg
      v-if="copied"
      class="copy-check"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path d="m5 12 4 4L19 6" />
    </svg>
    <IconCopy v-else :size="14" />
    <span>{{ label }}</span>
  </button>
</template>

<style scoped>
.app-copy-button {
  display: inline-flex;
  align-items: center;
  text-wrap: nowrap;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: white;
  color: #475569;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  line-height: 1;
}

.app-copy-button:hover:not(:disabled) {
  background: #f8fafc;
  border-color: #94a3b8;
  color: #1e293b;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
}

.app-copy-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  filter: grayscale(1);
}

.app-copy-button._primary {
  background: #0a66c2;
  border-color: #0a66c2;
  color: white;
}

.app-copy-button._primary:hover:not(:disabled) {
  background: #004182;
  border-color: #004182;
  color: white;
}

.app-copy-button._success,
.app-copy-button._success:hover:not(:disabled) {
  background: #ecfdf5;
  border-color: #166534;
  color: #166534;
  box-shadow: none;
  cursor: default;
}

.copy-check {
  flex: 0 0 auto;
  stroke: currentColor;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.app-copy-button i {
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
