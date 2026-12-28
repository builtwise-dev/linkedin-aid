<script lang="ts" setup>
import IconChevronDown from '@/components/icons/IconChevronDown.vue';
import CompanyPage from '@/entrypoints/popup/pages/CompanyPage.vue';
import LeadPage from '@/entrypoints/popup/pages/LeadPage.vue';
import type { CapturedRecord } from '@/entrypoints/popup/helpers/recent-records';

defineProps<{
  record: CapturedRecord;
}>();

const emit = defineEmits<{
  back: [];
}>();
</script>

<template>
  <div>
    <div class="record-header">
      <button type="button" class="back-button" @click="emit('back')">
        <IconChevronDown class="back-icon" aria-hidden="true" />
        Recent
      </button>
    </div>

    <LeadPage v-if="record.kind === 'lead'" :lead-urn="record.urn" />
    <CompanyPage v-else :company-urn="record.urn" />
  </div>
</template>

<style scoped>
.record-header {
  position: sticky;
  z-index: 1;
  top: 0;
  display: flex;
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
