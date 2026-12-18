<script setup lang="ts">
import { ref } from 'vue';
import {
  useCrmWorkspaceRoute,
  type CrmWorkspaceSimpleRouteName,
} from '@/composables/crm/useCrmWorkspaceRoute';

type NavigationItem = {
  title: string;
  icon: string;
  to: CrmWorkspaceSimpleRouteName;
  exact?: boolean;
};
type NavigationGroup = {
  groupName: string;
  icon: string;
  items: NavigationItem[];
  favoriteSection?: boolean;
};

const emit = defineEmits<{ openCommandPalette: [] }>();
const { toWorkspaceRoute } = useCrmWorkspaceRoute();

const primaryItems: NavigationItem[] = [
  { title: 'Home', icon: 'mdi-home-outline', to: 'crm-home', exact: true },
  { title: 'Calendar', icon: 'mdi-calendar-month-outline', to: 'crm-calendar' },
  { title: 'Meetings', icon: 'mdi-video-outline', to: 'crm-meetings' },
  { title: 'Tasks', icon: 'mdi-check-circle-outline', to: 'crm-tasks' },
];

const navigationGroups: NavigationGroup[] = [
  {
    groupName: 'Engage',
    icon: 'mdi-bullhorn-outline',
    items: [
      { title: 'Actions', icon: 'mdi-lightning-bolt-outline', to: 'crm-actions' },
      { title: 'Messaging', icon: 'mdi-message-outline', to: 'crm-messaging' },
      { title: 'Sequences', icon: 'mdi-format-list-numbered', to: 'crm-sequences' },
      { title: 'Workflows', icon: 'mdi-graph-outline', to: 'crm-workflows' },
      { title: 'Activity', icon: 'mdi-timeline-text-outline', to: 'crm-activity' },
    ],
  },
  {
    groupName: 'Data',
    icon: 'mdi-database-outline',
    items: [
      { title: 'People', icon: 'mdi-account-multiple-outline', to: 'crm-people' },
      { title: 'Companies', icon: 'mdi-domain', to: 'crm-companies' },
      { title: 'Deals', icon: 'mdi-handshake-outline', to: 'crm-deals' },
    ],
  },
  {
    groupName: 'Favorites',
    icon: 'mdi-star-outline',
    items: [],
    favoriteSection: true,
  },
];

// Every group starts expanded; users can still collapse them individually.
// The list uses the "multiple" open strategy: Vuetify's default "list" strategy
// replaces the opened groups with the active route's parent path on load.
const openedGroups = ref<string[]>(navigationGroups.map((group) => group.groupName));
</script>

<template>
  <v-navigation-drawer width="264" color="surface">
    <template #prepend>
      <v-list-item class="px-6 py-4">
        <template #prepend>
          <v-avatar color="primary" rounded="lg" size="40">
            <v-icon icon="mdi-linkedin" color="white" />
          </v-avatar>
        </template>
        <v-list-item-title class="text-title-medium font-weight-bold">
          LinkedIn AID
        </v-list-item-title>
        <v-list-item-subtitle>CRM workspace</v-list-item-subtitle>
      </v-list-item>
      <div class="px-3 pb-2">
        <v-btn
          block
          prepend-icon="mdi-magnify"
          :variant="$vuetify.theme.current.dark ? 'tonal' : undefined"
          class="justify-space-between"
          @click="emit('openCommandPalette')"
        >
          Search CRM
          <template #append>
            <v-hotkey keys="cmd+k" display-mode="icon" platform="auto" />
          </template>
        </v-btn>
      </div>
      <v-divider />
    </template>

    <v-list
      v-model:opened="openedGroups"
      open-strategy="multiple"
      class="crm-navigation"
      nav
    >
      <v-list-item
        v-for="item in primaryItems"
        :key="item.to"
        :to="toWorkspaceRoute(item.to)"
        :exact="item.exact"
        :prepend-icon="item.icon"
        :title="item.title"
        :lines="false"
        density="compact"
        color="primary"
      />

      <v-divider class="mt-1" />

      <v-list-group
        v-for="group in navigationGroups"
        :key="group.groupName"
        :value="group.groupName"
      >
        <template #activator="{ props }">
          <v-list-item
            v-bind="props"
            :title="group.groupName"
            :prepend-icon="group.icon"
            density="compact"
          />
        </template>

        <v-list-item
          v-for="item in group.items"
          :key="item.to"
          :to="toWorkspaceRoute(item.to)"
          :exact="item.exact"
          :prepend-icon="item.icon"
          :title="item.title"
          :lines="false"
          density="compact"
          color="primary"
        />

        <v-list-item
          v-if="group.favoriteSection && !group.items.length"
          title="No favorites yet"
          disabled
          density="compact"
        />
      </v-list-group>
    </v-list>

    <template #append>
      <v-divider />
      <v-list nav>
        <v-list-item
          :to="{ name: 'crm-settings-general' }"
          prepend-icon="mdi-cog-outline"
          append-icon="mdi-arrow-right"
          title="CRM settings"
        />
      </v-list>
    </template>
  </v-navigation-drawer>
</template>
