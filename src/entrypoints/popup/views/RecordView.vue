<script lang="ts" setup>
import PopupBackHeader from '@/entrypoints/popup/components/PopupBackHeader.vue';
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
    <PopupBackHeader @back="emit('back')" />

    <LeadPage v-if="record.kind === 'lead'" :lead-urn="record.urn" />
    <CompanyPage v-else :company-urn="record.urn" />
  </div>
</template>
