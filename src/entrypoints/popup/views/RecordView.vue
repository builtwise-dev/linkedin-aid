<script lang="ts" setup>
import PopupBackHeader from '@/entrypoints/popup/components/PopupBackHeader.vue';
import CompanyPage from '@/entrypoints/popup/pages/CompanyPage.vue';
import LeadPage from '@/entrypoints/popup/pages/LeadPage.vue';
import SavedRecordPage from '@/entrypoints/popup/pages/SavedRecordPage.vue';
import type { RecentRecord } from '@/entrypoints/popup/helpers/recent-records';

defineProps<{
  record: RecentRecord;
}>();

const emit = defineEmits<{
  back: [];
}>();
</script>

<template>
  <div>
    <PopupBackHeader @back="emit('back')" />

    <SavedRecordPage v-if="!record.capturedUrn" :record="record" />
    <LeadPage v-else-if="record.kind === 'lead'" :lead-urn="record.capturedUrn" />
    <CompanyPage v-else :company-urn="record.capturedUrn" />
  </div>
</template>
