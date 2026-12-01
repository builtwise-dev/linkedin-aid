<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import { useCrmWorkspaces } from '@/composables/useCrmWorkspaces';
import CrmWorkspaceDetailsCard from './components/CrmWorkspaceDetailsCard.vue';
import CrmWorkspaceInviteDialog from './components/CrmWorkspaceInviteDialog.vue';
import CrmWorkspaceMembersCard from './components/CrmWorkspaceMembersCard.vue';

const route = useRoute();
const {
  workspaces,
  loading,
  updateWorkspaceName,
  getWorkspaceMembers,
  getSentInvitations,
  withdrawWorkspaceInvitation,
  inviteToWorkspace,
} = useCrmWorkspaces();
const workspaceId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const workspace = computed(() => workspaces.value.find((item) => item.id === workspaceId.value));
const inviteDialogOpen = ref(false);
const membersRefreshKey = ref(0);
</script>

<template>
  <v-container>
    <CrmPageHeading
      :title="workspace?.name || 'Workspace'"
      eyebrow="CRM SETTINGS"
      description="Manage this workspace, its members, and invitations."
    />

    <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-4" />

    <v-row v-if="workspace" class="ga-4">
      <v-col cols="12">
        <CrmWorkspaceDetailsCard
          :workspace="workspace"
          :update-workspace-name="updateWorkspaceName"
        />
      </v-col>
      <v-col cols="12">
        <CrmWorkspaceMembersCard
          :workspace="workspace"
          :refresh-key="membersRefreshKey"
          :get-workspace-members="getWorkspaceMembers"
          :get-sent-invitations="getSentInvitations"
          :withdraw-workspace-invitation="withdrawWorkspaceInvitation"
          @invite="inviteDialogOpen = true"
        />
      </v-col>
    </v-row>

    <v-alert v-else-if="!loading" type="info" variant="tonal">
      This workspace isn’t available. Choose another workspace from the navigation.
    </v-alert>

    <CrmWorkspaceInviteDialog
      v-if="workspace"
      v-model="inviteDialogOpen"
      :workspace-id="workspace.id"
      :workspace-name="workspace.name"
      :invite-to-workspace="inviteToWorkspace"
      @sent="membersRefreshKey++"
    />
  </v-container>
</template>
