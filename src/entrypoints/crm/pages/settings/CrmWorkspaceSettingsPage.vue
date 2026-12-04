<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import { useCrmWorkspaces } from '@/composables/crm/useCrmWorkspaces';
import CrmWorkspaceDetailsCard from './components/CrmWorkspaceDetailsCard.vue';
import CrmWorkspaceMembersCard from './components/CrmWorkspaceMembersCard.vue';

const route = useRoute();
const {
  workspaces,
  loading,
  updateWorkspaceName,
  deleteWorkspace,
  getWorkspaceMembers,
  getSentInvitations,
  withdrawWorkspaceInvitation,
  updateWorkspaceMemberRole,
  removeWorkspaceMember,
  leaveWorkspace,
  inviteToWorkspace,
} = useCrmWorkspaces();
const workspaceId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const workspace = computed(() => workspaces.value.find((item) => item.id === workspaceId.value));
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
          :delete-workspace="deleteWorkspace"
          :owned-workspace-count="workspaces.filter((item) => item.role === 'owner').length"
        />
      </v-col>
      <v-col cols="12">
        <CrmWorkspaceMembersCard
          :workspace="workspace"
          :get-workspace-members="getWorkspaceMembers"
          :get-sent-invitations="getSentInvitations"
          :withdraw-workspace-invitation="withdrawWorkspaceInvitation"
          :update-workspace-member-role="updateWorkspaceMemberRole"
          :remove-workspace-member="removeWorkspaceMember"
          :leave-workspace="leaveWorkspace"
          :invite-to-workspace="inviteToWorkspace"
        />
      </v-col>
    </v-row>

    <v-alert v-else-if="!loading" type="info" variant="tonal">
      This workspace isn’t available. Choose another workspace from the navigation.
    </v-alert>
  </v-container>
</template>
