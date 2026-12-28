<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { useDisplay } from 'vuetify';
import { db } from '@/db/schema';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import { getSearchSessionProgress } from '@/helpers/search-session-helper';
import { storageService } from '@/services/storage-service';
import { useDataStore } from '@/store/data-store';
import SearchSessionLeads from '@/components/search-sessions/SearchSessionLeads.vue';
import SearchSessionPreview from '@/components/search-sessions/SearchSessionPreview.vue';
import { SearchSessionSource } from '@/types/linkedin/search/search';
import type { LocalData } from '@/store/data-store';
import type { OptionalDeepReadonly } from '@/types/common';
import type { Lead } from '@/types/linkedin/lead/lead';
import type { SearchSession } from '@/types/linkedin/search/search';

interface Props {
  /** Sessions that match the page search, newest first. */
  searchSessions: OptionalDeepReadonly<SearchSession[]>;
  matchingLeadUrns: Set<string>;
  searchQuery: string | null;
}
const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'openDetail', entity: Lead | SearchSession): void;
  (e: 'editRelations', lead: Lead): void;
}>();

const PAGE_SIZE = 50;

const { searchSessionsMap, searchSessionsLayout } = useDataStore();
const { confirmAction } = useConfirmDialog();
const { notifySuccess } = useSnackbar();
const { lgAndUp } = useDisplay();

// Filters
const sourceFilter = ref<'all' | SearchSessionSource>('all');
const statusFilter = ref<'all' | 'complete' | 'partial'>('all');

const sourceOptions = [
  { title: 'All sources', value: 'all' },
  { title: 'Search', value: SearchSessionSource.SEARCH },
  { title: 'Company', value: SearchSessionSource.COMPANY },
];

const statusOptions = [
  { title: 'Any progress', value: 'all' },
  { title: 'Fully captured', value: 'complete' },
  { title: 'Partly captured', value: 'partial' },
];

const filteredSessions = computed(() =>
  [...props.searchSessions].filter((searchSession) => {
    if (sourceFilter.value !== 'all' && searchSession.source !== sourceFilter.value) return false;
    if (statusFilter.value === 'all') return true;

    const { isComplete } = getSearchSessionProgress(searchSession);
    return isComplete === (statusFilter.value === 'complete');
  }),
);

const hasFilters = computed(() => sourceFilter.value !== 'all' || statusFilter.value !== 'all');

const resetFilters = () => {
  sourceFilter.value = 'all';
  statusFilter.value = 'all';
};

// Pagination
const page = ref(1);
const pageCount = computed(() => Math.max(1, Math.ceil(filteredSessions.value.length / PAGE_SIZE)));

const paginatedSessions = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE;
  return filteredSessions.value.slice(start, start + PAGE_SIZE);
});

watch(pageCount, (count) => {
  if (page.value > count) page.value = count;
});

watch([() => props.searchQuery, sourceFilter, statusFilter], () => {
  page.value = 1;
});

// Layout
const layout = computed({
  // The side panel needs a wide window, so narrow ones always unfold leads inline.
  get: () => (lgAndUp.value ? searchSessionsLayout.value : 'inline'),
  set: (value: LocalData['searchSessionsLayout']) => {
    void storageService.setLocal({ searchSessionsLayout: value });
  },
});

const expandedIds = ref(new Set<string>());
const activeId = ref<string | null>(null);

const activeSession = computed(
  () =>
    paginatedSessions.value.find((searchSession) => searchSession.id === activeId.value) ??
    paginatedSessions.value[0],
);

const openSession = (id: string) => {
  if (layout.value === 'split') {
    activeId.value = id;
  } else if (!expandedIds.value.delete(id)) {
    expandedIds.value.add(id);
  }
};

// Selection
const selectedIds = ref(new Set<string>());

const toggleSelection = (id: string, selected: boolean) => {
  if (selected) {
    selectedIds.value.add(id);
  } else {
    selectedIds.value.delete(id);
  }
};

const allSelected = computed({
  get: () =>
    filteredSessions.value.length > 0 &&
    filteredSessions.value.every(({ id }) => selectedIds.value.has(id)),
  set: (selected) => {
    filteredSessions.value.forEach(({ id }) => toggleSelection(id, selected));
  },
});

const storedCount = computed(() => Object.keys(searchSessionsMap.value).length);

const clearAll = async () => {
  const confirmed = await confirmAction({
    title: 'Clear all stored search sessions?',
    message: 'All saved search session data will be permanently removed from this device.',
    confirmText: 'Clear',
  });
  if (!confirmed) return;

  await db.searchSessions.clear();
  selectedIds.value.clear();
  notifySuccess('Search sessions cleared.');
};

const clearSelected = async () => {
  const ids = Array.from(selectedIds.value);
  if (ids.length === 0) return;

  const confirmed = await confirmAction({
    title: `Clear ${ids.length} selected search sessions?`,
    message: `The ${ids.length} selected search sessions will be permanently removed from this device.`,
    confirmText: 'Clear',
  });
  if (!confirmed) return;

  await db.searchSessions.bulkDelete(ids);
  selectedIds.value.clear();
  notifySuccess(`${ids.length} search sessions cleared.`);
};
</script>

<template>
  <div>
    <div class="toolbar mb-3">
      <v-checkbox
        v-model="allSelected"
        label="Select All"
        hide-details
        density="compact"
        color="primary"
        class="flex-grow-0"
      />

      <v-select
        v-model="sourceFilter"
        :items="sourceOptions"
        aria-label="Filter by source"
        density="compact"
        variant="outlined"
        hide-details
        class="filter"
      />

      <v-select
        v-model="statusFilter"
        :items="statusOptions"
        aria-label="Filter by capture progress"
        density="compact"
        variant="outlined"
        hide-details
        class="filter"
      />

      <v-spacer />

      <v-btn-toggle
        v-if="lgAndUp"
        v-model="layout"
        mandatory
        divided
        density="compact"
        variant="outlined"
        color="primary"
        aria-label="Layout"
      >
        <v-btn
          value="inline"
          size="small"
          title="Show leads under each session"
          aria-label="Show leads under each session"
        >
          <v-icon icon="mdi-view-agenda-outline" size="18" />
        </v-btn>

        <v-btn
          value="split"
          size="small"
          title="Show leads side by side"
          aria-label="Show leads side by side"
        >
          <v-icon icon="mdi-view-agenda-outline" size="18" class="mdi-rotate-90" />
        </v-btn>
      </v-btn-toggle>

      <v-btn
        color="error"
        variant="outlined"
        size="small"
        :disabled="selectedIds.size === 0"
        @click="clearSelected"
      >
        Clear Selected ({{ selectedIds.size }})
      </v-btn>

      <v-btn color="error" size="small" :disabled="storedCount === 0" @click="clearAll">
        Clear All
      </v-btn>
    </div>

    <div v-if="filteredSessions.length > 0" :class="{ 'split-layout': layout === 'split' }">
      <div class="sessions-pane">
        <template v-for="(searchSession, index) in paginatedSessions" :key="searchSession.id">
          <SearchSessionPreview
            :search-session="searchSession"
            selectable
            show-expiration
            :selected="selectedIds.has(searchSession.id)"
            :expandable="layout === 'inline'"
            :expanded="expandedIds.has(searchSession.id)"
            :active="layout === 'split' && searchSession.id === activeSession?.id"
            @open="openSession(searchSession.id)"
            @update:selected="(selected) => toggleSelection(searchSession.id, selected)"
          >
            <template #actions>
              <v-btn
                density="comfortable"
                icon="mdi-note-text-outline"
                variant="text"
                title="View full info"
                aria-label="View full info"
                @click="emit('openDetail', searchSession as SearchSession)"
              />
            </template>
          </SearchSessionPreview>

          <SearchSessionLeads
            v-if="layout === 'inline' && expandedIds.has(searchSession.id)"
            :search-session="searchSession"
            :matching-lead-urns="matchingLeadUrns"
            class="inline-leads"
            @open-detail="(lead) => emit('openDetail', lead)"
            @edit-relations="(lead) => emit('editRelations', lead)"
          />

          <v-divider v-if="index < paginatedSessions.length - 1" class="my-1" />
        </template>

        <v-pagination
          v-if="pageCount > 1"
          v-model="page"
          :length="pageCount"
          :total-visible="5"
          density="compact"
          class="mt-4"
        />
      </div>

      <!-- The key starts every session at the top with its first batch of leads. -->
      <div v-if="layout === 'split' && activeSession" :key="activeSession.id" class="leads-pane">
        <SearchSessionLeads
          :search-session="activeSession"
          :matching-lead-urns="matchingLeadUrns"
          @open-detail="(lead) => emit('openDetail', lead)"
          @edit-relations="(lead) => emit('editRelations', lead)"
        />
      </div>
    </div>

    <div v-else class="empty-state">
      <template v-if="storedCount === 0">No search sessions stored.</template>

      <template v-else>
        <div>No search sessions match.</div>

        <v-btn v-if="hasFilters" variant="text" color="primary" class="mt-2" @click="resetFilters">
          Reset filters
        </v-btn>
      </template>
    </div>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.filter {
  flex: 0 0 170px;
}

.inline-leads {
  margin: 4px 12px 12px 42px;
}

.split-layout {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  height: max(420px, calc(100dvh - 160px));
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
  overflow: hidden;
}

.split-layout .sessions-pane,
.leads-pane {
  min-height: 0;
  padding: 8px;
  overflow-y: auto;
}

.leads-pane {
  padding: 12px;
  border-left: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.empty-state {
  padding: 24px;
  text-align: center;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
