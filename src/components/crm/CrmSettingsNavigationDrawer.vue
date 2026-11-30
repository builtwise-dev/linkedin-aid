<script setup lang="ts">
const activeWorkspaceId = localStorage.getItem('crm-active-workspace');
const crmHome = activeWorkspaceId ? `/${activeWorkspaceId}` : '/';

const navigation = [
  { title: 'General', icon: 'mdi-cog-outline', to: '/settings/general' },
  { title: 'Workspace', icon: 'mdi-domain-cog-outline', to: '/settings/workspace' },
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

    <v-list nav>
      <v-list-item
        v-for="item in navigation"
        :key="item.to"
        :to="item.to"
        :prepend-icon="item.icon"
        :title="item.title"
        color="primary"
        rounded="lg"
      />
    </v-list>

    <template #append>
      <v-divider />
      <v-list nav>
        <v-list-item
          :to="crmHome"
          prepend-icon="mdi-arrow-left"
          title="Back to CRM"
          color="primary"
          rounded="lg"
        />
      </v-list>
    </template>
  </v-navigation-drawer>
</template>
