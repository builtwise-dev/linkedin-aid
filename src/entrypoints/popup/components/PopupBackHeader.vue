<script lang="ts" setup>
import IconChevronDown from '@/components/icons/IconChevronDown.vue';

const emit = defineEmits<{
  back: [];
}>();
</script>

<template>
  <div class="back-header">
    <button type="button" class="back-button" @click="emit('back')">
      <IconChevronDown class="back-icon" aria-hidden="true" />
      Back
    </button>
  </div>
</template>

<style scoped>
.back-header {
  position: sticky;
  z-index: 1;
  top: 0;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  height: 48px;
  padding: 0 var(--popup-space-2);
  border-bottom: 1px solid #e2e8f0;
  background: #fff;
}

.back-button {
  display: inline-flex;
  align-items: center;
  gap: var(--popup-space-1);
  padding: 6px 10px 6px 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #0a66c2;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.back-button:hover {
  background: #f3f8fd;
}

.back-icon {
  transform: rotate(90deg);
}
</style>
