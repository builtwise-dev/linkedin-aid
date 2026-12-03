<script setup lang="ts">
import { computed } from 'vue';
import { toWorkspaceRouteFor } from '@/composables/useCrmWorkspaceRoute';
import { useCrmWorkspaces } from '@/composables/useCrmWorkspaces';

const { workspaces } = useCrmWorkspaces();
const crmBackRoute = computed(() => {
  const workspaceId = workspaces.value[0]?.id;
  return workspaceId ? toWorkspaceRouteFor(workspaceId, 'crm-home') : { name: 'crm-entry' };
});

const navigation = [
  {
    groupName: 'Settings',
    items: [
      { title: 'General', icon: 'mdi-cog-outline', to: { name: 'crm-settings-general' } },
      { title: 'Profile', icon: 'mdi-account-outline', to: { name: 'crm-settings-profile' } },
      {
        title: 'Workspaces',
        icon: 'mdi-account-group-outline',
        to: { name: 'crm-settings-workspaces' },
      },
      {
        title: 'Subscription',
        icon: 'mdi-credit-card-outline',
        to: { name: 'crm-settings-subscription' },
      },
    ],
  },
  {
    groupName: 'Tools',
    items: [
      { title: 'AI', icon: 'mdi-auto-fix', to: { name: 'crm-settings-ai' } },
      { title: 'Plugins', icon: 'mdi-puzzle-outline', to: { name: 'crm-settings-plugins' } },
      { title: 'Integrations', icon: 'mdi-connection', to: { name: 'crm-settings-integrations' } },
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
        <v-list-item-title class="text-subtitle-1 font-weight-bold">CRM settings</v-list-item-title>
        <v-list-item-subtitle>Manage your CRM</v-list-item-subtitle>
      </v-list-item>
      <v-divider />
    </template>

    <v-list v-for="group in navigation" :key="group.groupName" nav>
      <v-list-subheader>{{ group.groupName }}</v-list-subheader>
      <v-list-item
        v-for="item in group.items"
        :key="item.to.name"
        :to="item.to"
        :prepend-icon="item.icon"
        :title="item.title"
        color="primary"
      />
    </v-list>

    <template #append>
      <v-divider />
      <v-list nav>
        <v-list-item
          :to="crmBackRoute"
          :disabled="!crmBackRoute"
          prepend-icon="mdi-arrow-left"
          title="Back to CRM"
        />
      </v-list>
    </template>
  </v-navigation-drawer>
</template>
