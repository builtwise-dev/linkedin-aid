<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, type RouteLocationRaw } from 'vue-router';
import CrmCreateWorkspaceDialog from '@/components/crm/CrmCreateWorkspaceDialog.vue';
import CrmSettingsWorkspaceSwitcher from '@/components/crm/CrmSettingsWorkspaceSwitcher.vue';
import {
  toWorkspaceSettingsRoute,
  useCrmSettingsWorkspace,
  usePreferredCrmWorkspaceId,
} from '@/composables/crm/useCrmSettingsWorkspace';
import { toWorkspaceRouteFor } from '@/composables/crm/useCrmWorkspaceRoute';
import { useCrmWorkspaces } from '@/composables/crm/useCrmWorkspaces';
import { useDataStore } from '@/store/data-store';
import AccountMenu from '@/components/common/layout/AccountMenu.vue';

type SectionId = 'account' | 'workspaces' | 'captured-data' | 'tools';

interface NavigationItem {
  title: string;
  /** Outline icon shown while the item is inactive. */
  icon: string;
  /** Filled icon shown on the active item, following Material Design 3 navigation. */
  activeIcon: string;
  to: RouteLocationRaw;
  badge?: number;
  /** How many records the page lists. */
  count?: number;
  /** Separates this item from the ones above it. */
  divider?: boolean;
}

interface NavigationSection {
  id: SectionId;
  title: string;
  description: string;
  icon: string;
  activeIcon: string;
  /** Where the rail button leads. */
  to: RouteLocationRaw;
  items: NavigationItem[];
  badge?: number;
}

const route = useRoute();
const { workspaces, workspacesLoading, invitations } = useCrmWorkspaces();
const { workspaceId, workspace } = useCrmSettingsWorkspace();
const preferredWorkspaceId = usePreferredCrmWorkspaceId();

/** Back to the CRM of the workspace being configured, else the one this tab last used. */
const crmBackRoute = computed(() => {
  const id = workspace.value?.id || preferredWorkspaceId.value;
  return id ? toWorkspaceRouteFor(id, 'crm-home') : { name: 'crm-entry' };
});

/**
 * The workspace whose pages the Workspaces panel shows: the one being configured, else the one
 * this tab last used in the CRM, else the first one.
 */
const panelWorkspace = computed(
  () =>
    workspace.value ??
    workspaces.value.find((item) => item.id === preferredWorkspaceId.value) ??
    workspaces.value[0],
);

/**
 * The id behind the panel's pages. It falls back to the address while the workspace list
 * reloads, e.g. after switching workspace clears the cache, so the pages stay in place.
 */
const panelWorkspaceId = computed(() => panelWorkspace.value?.id || workspaceId.value);

/** Shows the switcher whenever there is a workspace to show, including while it loads. */
const showWorkspaceSwitcher = computed(
  () => !!workspaceId.value || workspacesLoading.value || workspaces.value.length > 0,
);

const workspacesEntryRoute = computed<RouteLocationRaw>(() =>
  toWorkspaceSettingsRoute(panelWorkspaceId.value, 'crm-settings-workspace-overview'),
);

/** Pages that configure one workspace, shown below the workspace switcher. */
const workspacePageItems = (id: string): NavigationItem[] => [
  {
    title: 'Overview',
    icon: 'mdi-information-outline',
    activeIcon: 'mdi-information',
    to: toWorkspaceSettingsRoute(id, 'crm-settings-workspace-overview'),
  },
  {
    title: 'Members',
    icon: 'mdi-account-multiple-outline',
    activeIcon: 'mdi-account-multiple',
    to: toWorkspaceSettingsRoute(id, 'crm-settings-workspace-members'),
  },
  {
    title: 'Objects and fields',
    icon: 'mdi-view-grid-outline',
    activeIcon: 'mdi-view-grid',
    to: toWorkspaceSettingsRoute(id, 'crm-settings-objects'),
  },
  {
    title: 'Tags',
    icon: 'mdi-tag-multiple-outline',
    activeIcon: 'mdi-tag-multiple',
    to: toWorkspaceSettingsRoute(id, 'crm-settings-tags'),
  },
];

const { leadsMap, companiesMap, searchSessionsMap, connectionRequests } = useDataStore();

const createDialog = ref(false);

const sections = computed<NavigationSection[]>(() => [
  {
    id: 'account',
    title: 'Account',
    description: 'Your profile and plan',
    icon: 'mdi-account-circle-outline',
    activeIcon: 'mdi-account-circle',
    to: { name: 'crm-settings-general' },
    items: [
      {
        title: 'General',
        icon: 'mdi-cog-outline',
        activeIcon: 'mdi-cog',
        to: { name: 'crm-settings-general' },
      },
      {
        title: 'Profile',
        icon: 'mdi-account-outline',
        activeIcon: 'mdi-account',
        to: { name: 'crm-settings-profile' },
      },
      {
        title: 'Subscription',
        icon: 'mdi-credit-card-outline',
        activeIcon: 'mdi-credit-card',
        to: { name: 'crm-settings-subscription' },
      },
    ],
  },
  {
    id: 'workspaces',
    title: 'Workspaces',
    description: 'Teams, data and invitations',
    icon: 'mdi-office-building-outline',
    activeIcon: 'mdi-office-building',
    to: workspacesEntryRoute.value,
    badge: invitations.value.length,
    items: [
      ...(panelWorkspaceId.value ? workspacePageItems(panelWorkspaceId.value) : []),
      {
        title: 'Invitations',
        icon: 'mdi-email-outline',
        activeIcon: 'mdi-email',
        to: { name: 'crm-settings-workspace-invitations' },
        badge: invitations.value.length,
        divider: !!panelWorkspaceId.value,
      },
    ],
  },
  {
    id: 'captured-data',
    title: 'Captured data',
    description: 'From LinkedIn, in this browser',
    icon: 'mdi-database-outline',
    activeIcon: 'mdi-database',
    to: { name: 'captured-data-leads' },
    items: [
      {
        title: 'Leads',
        icon: 'mdi-account-multiple-outline',
        activeIcon: 'mdi-account-multiple',
        to: { name: 'captured-data-leads' },
        count: Object.keys(leadsMap.value).length,
      },
      {
        title: 'Companies',
        icon: 'mdi-domain',
        activeIcon: 'mdi-domain',
        to: { name: 'captured-data-companies' },
        count: Object.keys(companiesMap.value).length,
      },
      {
        title: 'Search sessions',
        icon: 'mdi-magnify',
        activeIcon: 'mdi-magnify',
        to: { name: 'captured-data-search-sessions' },
        count: Object.keys(searchSessionsMap.value).length,
      },
      {
        title: 'Connection requests',
        icon: 'mdi-account-plus-outline',
        activeIcon: 'mdi-account-plus',
        to: { name: 'captured-data-connection-requests' },
        count: connectionRequests.value.length,
      },
    ],
  },
  {
    id: 'tools',
    title: 'Tools',
    description: 'Copy, sync, AI and add-ons',
    icon: 'mdi-toolbox-outline',
    activeIcon: 'mdi-toolbox',
    to: { name: 'crm-settings-copy' },
    items: [
      {
        title: 'Copy',
        icon: 'mdi-content-copy',
        activeIcon: 'mdi-content-copy',
        to: { name: 'crm-settings-copy' },
      },
      {
        title: 'CRM Data Sync',
        icon: 'mdi-cloud-sync-outline',
        activeIcon: 'mdi-cloud-sync',
        to: { name: 'crm-settings-crm-sync' },
      },
      {
        title: 'AI',
        icon: 'mdi-creation-outline',
        activeIcon: 'mdi-creation',
        to: { name: 'crm-settings-ai' },
      },
      {
        title: 'Plugins',
        icon: 'mdi-puzzle-outline',
        activeIcon: 'mdi-puzzle',
        to: { name: 'crm-settings-plugins' },
      },
      {
        title: 'Integrations',
        icon: 'mdi-power-plug-outline',
        activeIcon: 'mdi-power-plug',
        to: { name: 'crm-settings-integrations' },
      },
    ],
  },
]);

/** The section the current page belongs to, from its place in the settings routes. */
const activeSectionId = computed<SectionId>(() => {
  if (workspaceId.value || route.name === 'crm-settings-workspace-invitations') return 'workspaces';

  if (route.path.startsWith('/settings/tools')) return 'tools';
  if (route.path.startsWith('/settings/captured-data')) return 'captured-data';

  return 'account';
});

const activeSection = computed(
  () => sections.value.find((section) => section.id === activeSectionId.value) ?? sections.value[0]!,
);
</script>

<template>
  <v-navigation-drawer permanent rail rail-width="96" color="surface-light">
    <template #prepend>
      <div class="d-flex justify-center pt-4 pb-6">
        <v-avatar rounded="0" color="transparent" size="40">
          <v-img src="/logo.svg" />
        </v-avatar>
      </div>
    </template>

    <nav aria-label="Settings sections">
      <v-navigation-btn
        v-for="section in sections"
        :key="section.id"
        :to="section.to"
        :active="section.id === activeSectionId"
        :icon="section.icon"
        :active-icon="section.activeIcon"
        :text="section.title"
        :badge="section.badge || false"
        stacked
      />
    </nav>

    <template #append>
      <div class="d-flex flex-column align-center ga-2 pb-4">
        <AccountMenu location="end">
          <template #activator="{ props, user }">
            <v-btn v-bind="props" icon variant="text" aria-label="Open profile menu">
              <v-avatar size="32" color="primary" variant="tonal">
                <v-img
                  v-if="user.photoURL"
                  :src="user.photoURL"
                  :alt="user.displayName || 'User'"
                />
                <v-icon v-else icon="mdi-account" size="20" />
              </v-avatar>
            </v-btn>
          </template>
        </AccountMenu>

        <v-navigation-btn :to="crmBackRoute" icon="mdi-arrow-left" text="CRM" stacked />
      </div>
    </template>
  </v-navigation-drawer>

  <v-navigation-drawer permanent width="264" color="surface">
    <template #prepend>
      <v-card-item
        :title="activeSection.title"
        :subtitle="activeSection.description"
        class="pt-5"
      />

      <div v-if="activeSectionId === 'workspaces' && showWorkspaceSwitcher" class="px-2">
        <CrmSettingsWorkspaceSwitcher :workspace="panelWorkspace" />
      </div>
    </template>

    <v-list nav>
      <template v-for="item in activeSection.items" :key="item.title">
        <v-divider v-if="item.divider" class="my-2" />

        <v-list-item
          :to="item.to"
          :title="item.title"
          density="comfortable"
          color="primary"
        >
          <template #prepend="{ isActive }">
            <v-icon :icon="isActive ? item.activeIcon : item.icon" />
          </template>

          <template v-if="item.badge || item.count !== undefined" #append>
            <v-badge v-if="item.badge" :content="item.badge" color="error" inline />
            <span v-else class="text-body-small text-medium-emphasis">{{ item.count }}</span>
          </template>
        </v-list-item>
      </template>

      <v-list-item
        v-if="activeSectionId === 'workspaces'"
        title="New workspace"
        prepend-icon="mdi-plus"
        density="comfortable"
        @click="createDialog = true"
      />
    </v-list>
  </v-navigation-drawer>

  <CrmCreateWorkspaceDialog v-model="createDialog" />
</template>
