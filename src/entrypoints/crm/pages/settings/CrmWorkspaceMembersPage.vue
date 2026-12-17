<script setup lang="ts">
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import { useCrmSettingsWorkspace } from '@/composables/crm/useCrmSettingsWorkspace';
import { useCrmWorkspaces } from '@/composables/crm/useCrmWorkspaces';
import CrmWorkspaceMembersCard from './components/CrmWorkspaceMembersCard.vue';

const {
  loading,
  getWorkspaceMembers,
  getSentInvitations,
  withdrawWorkspaceInvitation,
  updateWorkspaceMemberRole,
  removeWorkspaceMember,
  leaveWorkspace,
  inviteToWorkspace,
} = useCrmWorkspaces();

const { workspace } = useCrmSettingsWorkspace();
</script>

<template>
  <v-container>
    <CrmPageHeading
      :eyebrow="workspace?.name ?? 'Workspace'"
      title="Members"
      description="Invite teammates, change their roles, and manage pending invitations."
    />

    <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-4" />

    <CrmWorkspaceMembersCard
      v-if="workspace"
      :workspace="workspace"
      :get-workspace-members="getWorkspaceMembers"
      :get-sent-invitations="getSentInvitations"
      :withdraw-workspace-invitation="withdrawWorkspaceInvitation"
      :update-workspace-member-role="updateWorkspaceMemberRole"
      :remove-workspace-member="removeWorkspaceMember"
      :leave-workspace="leaveWorkspace"
      :invite-to-workspace="inviteToWorkspace"
    />

    <v-alert v-else-if="!loading" type="info" variant="tonal">
      This workspace isn’t available. Choose another one in the settings menu.
    </v-alert>
  </v-container>
</template>
