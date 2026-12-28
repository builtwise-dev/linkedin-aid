<script lang="ts" setup>
import { defineAsyncComponent, ref } from 'vue';
import { isCapturedPageUrl } from '@/helpers/url-helpers';
import CapturedDataView from '@/entrypoints/popup/views/CapturedDataView.vue';
import RecentView from '@/entrypoints/popup/views/RecentView.vue';
import RecordView from '@/entrypoints/popup/views/RecordView.vue';
import { usePopupConfirm } from '@/entrypoints/popup/composables/usePopupConfirm';
import type { CapturedRecord } from '@/entrypoints/popup/helpers/recent-records';

const PopupConfirmDialog = defineAsyncComponent(
  () => import('@/entrypoints/popup/components/PopupConfirmDialog.vue'),
);

const props = defineProps<{
  /** Address of the tab the popup was opened on. */
  tabUrl: string;
}>();

const { popupConfirmationState } = usePopupConfirm();

const isCapturedPage = isCapturedPageUrl(props.tabUrl);
const openedRecord = ref<CapturedRecord | null>(null);
</script>

<template>
  <CapturedDataView v-if="isCapturedPage" :tab-url="tabUrl" />

  <template v-else>
    <RecordView v-if="openedRecord" :record="openedRecord" @back="openedRecord = null" />

    <!-- Kept while a record is open, so going back shows the lists at once. -->
    <KeepAlive>
      <RecentView v-if="!openedRecord" @open="openedRecord = $event" />
    </KeepAlive>
  </template>

  <PopupConfirmDialog v-if="popupConfirmationState.open" />
</template>
