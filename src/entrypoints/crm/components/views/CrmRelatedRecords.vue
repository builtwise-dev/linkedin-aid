<script setup lang="ts">
import type { CrmRelatedRecord } from '@/composables/crm/crmViewQuery';
import CrmRecordAvatar from './CrmRecordAvatar.vue';

defineProps<{
  records: CrmRelatedRecord[];
  icon: string;
}>();
</script>

<template>
  <!-- Inline, so the text around it cuts off a long list with an ellipsis. -->
  <span v-for="(record, index) in records" :key="index" class="related-record">
    <CrmRecordAvatar :image="record.image" :icon="icon" class="mr-1" />
    {{ record.name }}
  </span>
</template>

<style scoped>
.related-record + .related-record {
  margin-inline-start: 12px;
}
</style>
