<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { toWorkspaceRouteFor } from '@/composables/crm/useCrmWorkspaceRoute';
import { useCrmWorkspaces } from '@/composables/crm/useCrmWorkspaces';
import { getPreferredCrmWorkspaceId } from '@/entrypoints/crm/utils/workspace-preference';

const { workspaces } = useCrmWorkspaces();
const preferredWorkspaceId = ref<string>();
watch(
  workspaces,
  (items) => {
    void getPreferredCrmWorkspaceId(items).then((id) => (preferredWorkspaceId.value = id));
  },
  { immediate: true },
);
const crmBackRoute = computed(() => {
  const workspaceId = workspaces.value.some((item) => item.id === preferredWorkspaceId.value)
    ? preferredWorkspaceId.value
    : workspaces.value[0]?.id;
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
        title: 'Objects and fields',
        icon: 'mdi-view-grid-outline',
        to: { name: 'crm-settings-objects' },
      },
      { title: 'Tags', icon: 'mdi-tag-multiple-outline', to: { name: 'crm-settings-tags' } },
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
        <v-list-item-title class="text-title-medium font-weight-bold">CRM settings</v-list-item-title>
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
