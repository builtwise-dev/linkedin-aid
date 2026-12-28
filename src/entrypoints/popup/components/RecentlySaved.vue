<script lang="ts" setup>
import { computed, onActivated } from 'vue';
import { useCrmRecentRecords } from '@/composables/crm/useCrmRecentRecords';
import { useDataStore } from '@/store/data-store';
import {
  getRecentlySaved,
  type CapturedRecord,
} from '@/entrypoints/popup/helpers/recent-records';
import RecentListSkeleton from '@/entrypoints/popup/components/RecentListSkeleton.vue';
import RecentRecordList from '@/entrypoints/popup/components/RecentRecordList.vue';

// Rendered with the workspace as its key, so another workspace starts over.
const props = defineProps<{
  workspaceId: string;
  /** Shows every record instead of the first few. */
  expanded?: boolean;
}>();

const emit = defineEmits<{
  open: [record: CapturedRecord];
  showAll: [];
}>();

const { leadsMap, companiesMap } = useDataStore();
const { people, companies, isLoaded, error, refetch } = useCrmRecentRecords(props.workspaceId);

const records = computed(() =>
  getRecentlySaved(
    people.value,
    companies.value,
    Object.values(leadsMap.value),
    Object.values(companiesMap.value),
  ),
);

// Coming back from a record: it may have been saved, updated or removed there.
let isFirstActivation = true;
onActivated(() => {
  if (!isFirstActivation) void refetch()?.catch(() => undefined);
  isFirstActivation = false;
});
</script>

<template>
  <RecentRecordList
    v-if="records.length"
    :records="records"
    :expanded="expanded"
    @open="emit('open', $event)"
    @show-all="emit('showAll')"
  />

  <p v-else-if="error" class="recent-message error" role="alert">
    Could not load saved records. {{ error.message }}
  </p>

  <RecentListSkeleton v-else-if="!isLoaded" />

  <p v-else class="recent-message">
    Nothing saved yet. Open a viewed lead or company and save it.
  </p>
</template>
