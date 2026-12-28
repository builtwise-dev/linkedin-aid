<script lang="ts" setup>
import { computed } from 'vue';
import LeadPage from '@/entrypoints/popup/pages/LeadPage.vue';
import LeadSearchPage from '@/entrypoints/popup/pages/LeadSearchPage.vue';
import CompanyPage from '@/entrypoints/popup/pages/CompanyPage.vue';
import {
  isSalesNavigatorLeadUrl,
  isSalesNavigatorPeopleSearchUrl,
} from '@/helpers/url-helpers';

interface Props {
  /** A page that `isCapturedPageUrl` accepts. */
  tabUrl: string;
}
const props = defineProps<Props>();

const isLeadPage = computed(() => isSalesNavigatorLeadUrl(props.tabUrl));
const isPeopleSearchPage = computed(() => isSalesNavigatorPeopleSearchUrl(props.tabUrl));
</script>

<template>
  <div class="captured-data-view">
    <LeadPage
      v-if="isLeadPage"
      :tab-url="props.tabUrl"
    />

    <LeadSearchPage
      v-else-if="isPeopleSearchPage"
      :tab-url="props.tabUrl"
    />

    <CompanyPage
      v-else
      :tab-url="props.tabUrl"
    />
  </div>
</template>

<style scoped>
.captured-data-view {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}
</style>
