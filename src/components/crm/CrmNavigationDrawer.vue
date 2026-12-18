<script setup lang="ts">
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
type NavigationGroup = { groupName: string; items: NavigationItem[]; favoriteSection?: boolean };

const emit = defineEmits<{ openCommandPalette: [] }>();
const { toWorkspaceRoute } = useCrmWorkspaceRoute();

const navigation: NavigationGroup[] = [
  {
    groupName: '',
    items: [
      { title: 'Home', icon: 'mdi-home-outline', to: 'crm-home', exact: true },
      { title: 'Calendar', icon: 'mdi-calendar-month-outline', to: 'crm-calendar' },
      { title: 'Meetings', icon: 'mdi-video-outline', to: 'crm-meetings' },
      { title: 'Tasks', icon: 'mdi-check-circle-outline', to: 'crm-tasks' },
    ],
  },
  { groupName: 'Favorites', items: [], favoriteSection: true },
  {
    groupName: 'Engage',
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
    items: [
      { title: 'People', icon: 'mdi-account-multiple-outline', to: 'crm-people' },
      { title: 'Companies', icon: 'mdi-domain', to: 'crm-companies' },
      { title: 'Deals', icon: 'mdi-handshake-outline', to: 'crm-deals' },
    ],
  },
];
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

    <v-list v-for="group in navigation" :key="group.groupName || 'primary'" nav>
      <template v-if="group.groupName">
        <v-list-group :value="group.groupName">
          <template #activator="{ props }">
            <v-list-item
              v-bind="props"
              :title="group.groupName"
              :prepend-icon="group.favoriteSection ? 'mdi-star-outline' : undefined"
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
            density="comfortable"
            color="primary"
          />
          <v-list-item
            v-if="group.favoriteSection && !group.items.length"
            title="No favorites yet"
            disabled
            density="compact"
          />
        </v-list-group>
      </template>
      <v-list-item
        v-else
        v-for="item in group.items"
        :key="item.to"
        :to="toWorkspaceRoute(item.to)"
        :exact="item.exact"
        :prepend-icon="item.icon"
        :title="item.title"
        :lines="false"
        density="comfortable"
        color="primary"
      />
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
