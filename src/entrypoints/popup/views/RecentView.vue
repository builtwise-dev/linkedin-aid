<script lang="ts" setup>
import { computed, inject, nextTick, onActivated, ref, watch } from 'vue';
import { useAuth } from '@/composables/useAuth';
import { useCrmWorkspaces } from '@/composables/crm/useCrmWorkspaces';
import { CRM_ACTIVE_WORKSPACE_KEY } from '@/constants/workspace';
import { popupWorkspaceIdKey } from '@/entrypoints/popup/context/workspace-context';
import {
  RECENT_LIMIT,
  getRecentlyViewed,
  type CapturedRecord,
} from '@/entrypoints/popup/helpers/recent-records';
import { storageService } from '@/services/storage-service';
import { useDataStore } from '@/store/data-store';
import AppSelect from '@/components/ui/AppSelect.vue';
import PopupBackHeader from '@/entrypoints/popup/components/PopupBackHeader.vue';
import RecentListSkeleton from '@/entrypoints/popup/components/RecentListSkeleton.vue';
import RecentRecordList from '@/entrypoints/popup/components/RecentRecordList.vue';
import RecentlySaved from '@/entrypoints/popup/components/RecentlySaved.vue';

const emit = defineEmits<{
  open: [record: CapturedRecord];
}>();

type RecentGroup = 'viewed' | 'saved';

/** The group shown on its own, with all of its recent records. */
const expandedGroup = ref<RecentGroup | null>(null);
const contentElement = ref<HTMLElement | null>(null);
let previousScroll = 0;

const scrollContent = async (top: number) => {
  await nextTick();
  if (contentElement.value) contentElement.value.scrollTop = top;
};

const setExpandedGroup = (group: RecentGroup | null) => {
  expandedGroup.value = group;
  void scrollContent(0);
};

const openRecord = (record: CapturedRecord) => {
  previousScroll = contentElement.value?.scrollTop ?? 0;
  emit('open', record);
};

// The browser forgets the position while a record replaces this view.
onActivated(() => void scrollContent(previousScroll));

const { leadsMap, companiesMap } = useDataStore();

const viewedRecords = computed(() =>
  getRecentlyViewed(Object.values(leadsMap.value), Object.values(companiesMap.value)),
);

const { user, loading: authLoading } = useAuth();
const { workspaces, workspacesLoading, workspacesError } = useCrmWorkspaces({
  enabled: computed(() => !!user.value),
});
const activeWorkspaceId = inject(popupWorkspaceIdKey, ref<string | undefined>());

const activeWorkspace = computed(() =>
  workspaces.value.find((workspace) => workspace.id === activeWorkspaceId.value),
);

const workspaceOptions = computed(() =>
  workspaces.value.map((workspace) => ({ label: workspace.name, value: workspace.id })),
);

/** The workspace used by the whole popup, including saving from LinkedIn. */
const selectedWorkspaceId = computed({
  get: () => activeWorkspace.value?.id ?? '',
  set: (workspaceId: string) => {
    activeWorkspaceId.value = workspaceId;
    void storageService.setLocal({ [CRM_ACTIVE_WORKSPACE_KEY]: workspaceId });
  },
});

// Without a usable stored choice, fall back to the first workspace.
watch(
  workspaces,
  (items) => {
    if (items.length && !activeWorkspace.value) selectedWorkspaceId.value = items[0].id;
  },
  { immediate: true },
);

/** The stored workspace is used right away, before the list of workspaces confirms it. */
const savedWorkspaceId = computed(() => {
  if (activeWorkspace.value) return activeWorkspace.value.id;
  return workspacesLoading.value || workspacesError.value ? activeWorkspaceId.value : undefined;
});

const crmUrl = computed(() =>
  activeWorkspace.value ? `crm.html#/${activeWorkspace.value.id}` : 'crm.html',
);
</script>

<template>
  <div class="recent-view">
    <PopupBackHeader v-if="expandedGroup" @back="setExpandedGroup(null)" />

    <header v-else class="recent-header">
      <h1>LinkedIn AID</h1>

      <nav aria-label="Extension pages">
        <a href="settings.html" target="_blank">Settings</a>
        <a :href="crmUrl" target="_blank">Open CRM</a>
      </nav>
    </header>

    <main ref="contentElement" class="recent-content">
      <section v-show="expandedGroup !== 'saved'" aria-labelledby="recently-viewed">
        <div class="recent-section-header">
          <h2 id="recently-viewed">Recently viewed</h2>
        </div>

        <RecentRecordList
          v-if="viewedRecords.length"
          :records="viewedRecords"
          :expanded="expandedGroup === 'viewed'"
          @open="openRecord"
          @show-all="setExpandedGroup('viewed')"
        />

        <p v-else class="recent-message">
          Leads and companies you open in Sales Navigator appear here.
        </p>

        <p v-if="expandedGroup === 'viewed'" class="recent-message more-links">
          Up to {{ RECENT_LIMIT }} latest records are shown.
          <a href="settings.html#/captured-data/permanent" target="_blank">
            View all in settings
          </a>
        </p>
      </section>

      <section v-show="expandedGroup !== 'viewed'" aria-labelledby="recently-saved">
        <div class="recent-section-header">
          <h2 id="recently-saved">Recently saved</h2>

          <AppSelect
            v-if="user && workspaceOptions.length > 1"
            v-model="selectedWorkspaceId"
            class="workspace-select"
            :items="workspaceOptions"
            aria-label="CRM workspace"
            compact
          />
        </div>

        <RecentListSkeleton v-if="authLoading" />

        <!-- Sign-in runs in the CRM tab: the popup closes once the Google window opens. -->
        <p v-else-if="!user" class="recent-message">
          <a href="crm.html" target="_blank">Sign in</a>
          to save leads and companies to your CRM.
        </p>

        <RecentlySaved
          v-else-if="savedWorkspaceId"
          :key="savedWorkspaceId"
          :workspace-id="savedWorkspaceId"
          :expanded="expandedGroup === 'saved'"
          @open="openRecord"
          @show-all="setExpandedGroup('saved')"
        />

        <RecentListSkeleton v-else-if="workspacesLoading" />

        <p v-else-if="workspacesError" class="recent-message error" role="alert">
          Could not load your workspaces. {{ workspacesError.message }}
        </p>

        <p v-else class="recent-message">
          <a href="crm.html#/settings/invitations" target="_blank">Create or join a workspace</a>
          to save leads and companies.
        </p>

        <p v-if="expandedGroup === 'saved' && activeWorkspace" class="recent-message more-links">
          Up to {{ RECENT_LIMIT }} latest records are shown. View all in the CRM:
          <a :href="`${crmUrl}/people`" target="_blank">People</a>
          <a :href="`${crmUrl}/companies`" target="_blank">Companies</a>
        </p>
      </section>
    </main>
  </div>
</template>

<style scoped>
.recent-view {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.recent-view a:focus-visible {
  outline-color: #0a66c2;
}

.recent-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 48px;
  padding: 0 var(--popup-space-4);
  border-bottom: 1px solid #e2e8f0;
}

.recent-header h1 {
  margin: 0;
  color: #1e293b;
  font-size: 1rem;
}

.recent-header nav {
  display: flex;
  gap: var(--popup-space-4);
}

.recent-header a {
  color: #0a66c2;
  font-size: 0.8rem;
  font-weight: 600;
  text-decoration: none;
}

.recent-header a:hover {
  text-decoration: underline;
}

.recent-content {
  flex: 1;
  min-height: 0;
  padding: var(--popup-space-2) var(--popup-space-2) var(--popup-space-4);
  overflow-y: auto;
}

.recent-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--popup-space-3);
  min-height: 40px;
  padding: 0 var(--popup-space-2);
}

.recent-section-header h2 {
  margin: 0;
  color: #475569;
  font-size: 0.8rem;
  font-weight: 600;
}

.more-links {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--popup-space-1) var(--popup-space-2);
  padding-top: var(--popup-space-4);
}

.workspace-select {
  max-width: 220px;
}
</style>
