<script lang="ts" setup>
import { useCapturedData } from '@/composables/captured-data/useCapturedData';
import SearchSessionsPanel from '@/components/search-sessions/SearchSessionsPanel.vue';

const { searchQuery, searchSessions, leadUrnsMatchingName, openDetail, openRelationModal } =
  useCapturedData();
</script>

<template>
  <SearchSessionsPanel
    v-model:search-query="searchQuery"
    :search-sessions="searchSessions"
    :matching-lead-urns="leadUrnsMatchingName"
    @open-detail="openDetail"
    @edit-relations="openRelationModal"
  />
</template>
