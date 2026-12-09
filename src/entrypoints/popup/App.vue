<script lang="ts" setup>
import { defineAsyncComponent, onMounted, ref } from 'vue';
import { browser } from 'wxt/browser';
import { useDataStore } from '@/store/data-store';
import CapturedDataView from '@/entrypoints/popup/views/CapturedDataView.vue';
import LegendView from '@/entrypoints/popup/views/LegendView.vue';
import { usePopupConfirm } from '@/entrypoints/popup/composables/usePopupConfirm';

const PopupConfirmDialog = defineAsyncComponent(
  () => import('@/entrypoints/popup/components/PopupConfirmDialog.vue'),
);
const { popupConfirmationState } = usePopupConfirm();

const tabUrl = ref('');
const isLinkedIn = ref(false);
const isLoading = ref(true);

const { isLoaded, loadData } = useDataStore();
loadData();

onMounted(async () => {
  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (tab?.url) {
      tabUrl.value = tab.url;
      isLinkedIn.value = tab.url.includes('linkedin.com');
    }
  } finally {
    isLoading.value = false;
  }
});
</script>

<template>
  <div v-if="isLoading || !isLoaded" class="loading">Loading...</div>
  <CapturedDataView v-else-if="isLinkedIn" :tab-url="tabUrl" />
  <LegendView v-else />

  <PopupConfirmDialog v-if="popupConfirmationState.open" />
</template>

<style scoped>
.loading {
  padding: 20px;
  text-align: center;
}
</style>
