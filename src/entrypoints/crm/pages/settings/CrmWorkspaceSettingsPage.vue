<script setup lang="ts">
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import { useCrmSettingsWorkspace } from '@/composables/crm/useCrmSettingsWorkspace';
import { useCrmWorkspaces } from '@/composables/crm/useCrmWorkspaces';
import CrmWorkspaceDetailsCard from './components/CrmWorkspaceDetailsCard.vue';

const { workspaces, loading, updateWorkspaceName, deleteWorkspace } = useCrmWorkspaces();
const { workspace } = useCrmSettingsWorkspace();
</script>

<template>
  <v-container>
    <CrmPageHeading
      :eyebrow="workspace?.name ?? 'Workspace'"
      title="Overview"
      description="Rename this workspace or delete it."
    />

    <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-4" />

    <CrmWorkspaceDetailsCard
      v-if="workspace"
      :workspace="workspace"
      :update-workspace-name="updateWorkspaceName"
      :delete-workspace="deleteWorkspace"
      :owned-workspace-count="workspaces.filter((item) => item.role === 'owner').length"
    />

    <v-alert v-else-if="!loading" type="info" variant="tonal">
      This workspace isn’t available. Choose another one in the settings menu.
    </v-alert>
  </v-container>
</template>
