<script setup lang="ts">
import { useRoute } from 'vue-router';
import { useCrmWorkspaces } from '@/composables/crm/useCrmWorkspaces';
import CrmWorkspaceAvatar from '@/components/crm/CrmWorkspaceAvatar.vue';

const route = useRoute();
const { workspaces, invitations } = useCrmWorkspaces();
</script>

<template>
  <v-navigation-drawer permanent width="252" color="surface" class="workspace-settings-drawer">
    <v-list nav>
      <v-list-item
        prepend-icon="mdi-view-grid-outline"
        title="All workspaces"
        color="primary"
        exact
        :to="{ name: 'crm-settings-workspaces' }"
      />
      <v-list-item
        :to="{ name: 'crm-settings-workspace-invitations' }"
        prepend-icon="mdi-email-outline"
        title="Invitations"
        color="primary"
        :active="route.name === 'crm-settings-workspace-invitations'"
      >
        <template #append>
          <v-badge v-if="invitations.length" :content="invitations.length" color="error" inline />
        </template>
      </v-list-item>
    </v-list>

    <v-divider />

    <v-list nav>
      <v-list-subheader>Workspaces</v-list-subheader>
      <v-list-item
        v-for="workspace in workspaces"
        :key="workspace.id"
        :to="{ name: 'crm-settings-workspace-detail', params: { id: workspace.id } }"
        :title="workspace.name"
        :active="route.params.id === workspace.id"
        color="primary"
      >
        <template #prepend>
          <CrmWorkspaceAvatar :seed="workspace.id" :name="workspace.name" :size="32" />
        </template>
      </v-list-item>
      <v-list-item
        v-if="!workspaces.length"
        title="No workspaces yet"
        subtitle="Create one to get started"
        prepend-icon="mdi-information-outline"
        disabled
      />
    </v-list>
  </v-navigation-drawer>

  <router-view />
</template>

<style scoped>
.workspace-settings-drawer {
  border-right: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
</style>
