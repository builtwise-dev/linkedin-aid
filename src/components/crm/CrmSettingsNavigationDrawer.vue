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

type SectionId = 'account' | 'workspaces' | 'tools';

interface NavigationItem {
  title: string;
  /** Outline icon shown while the item is inactive. */
  icon: string;
  /** Filled icon shown on the active item, following Material Design 3 navigation. */
  activeIcon: string;
  to: RouteLocationRaw;
  badge?: number;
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
    id: 'tools',
    title: 'Tools',
    description: 'AI, plugins and integrations',
    icon: 'mdi-toolbox-outline',
    activeIcon: 'mdi-toolbox',
    to: { name: 'crm-settings-ai' },
    items: [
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
        <v-avatar color="primary" rounded="lg" size="40">
          <v-icon icon="mdi-linkedin" color="white" />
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
      <div class="pb-4">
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

          <template v-if="item.badge" #append>
            <v-badge :content="item.badge" color="error" inline />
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
