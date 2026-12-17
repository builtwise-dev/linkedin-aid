<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useAuth } from '@/composables/useAuth';
import {
  hasWorkspaceAdminAccess,
  type CrmWorkspace,
  type CrmWorkspaceMember,
  type SentWorkspaceInvitation,
} from '@/composables/crm/useCrmWorkspaces';
import CrmWorkspaceInviteDialog from './CrmWorkspaceInviteDialog.vue';
import { useCrmSettingsWorkspace } from '@/composables/crm/useCrmSettingsWorkspace';
import { useSnackbar } from '@/composables/useSnackbar';

const memberLimit = 100;
const props = defineProps<{
  workspace: CrmWorkspace;
  getWorkspaceMembers: (workspaceId: string) => Promise<CrmWorkspaceMember[]>;
  getSentInvitations: (workspaceId: string) => Promise<SentWorkspaceInvitation[]>;
  withdrawWorkspaceInvitation: (invitationId: string) => Promise<boolean>;
  updateWorkspaceMemberRole: (
    workspaceId: string,
    memberUserId: string,
    role: 'admin' | 'member',
  ) => Promise<boolean>;
  removeWorkspaceMember: (workspaceId: string, memberUserId: string) => Promise<boolean>;
  leaveWorkspace: (workspaceId: string) => Promise<boolean>;
  inviteToWorkspace: (
    workspaceId: string,
    email: string,
    role: 'admin' | 'member',
  ) => Promise<unknown>;
}>();
const members = ref<CrmWorkspaceMember[]>([]);
const router = useRouter();
const { routeAfterLeaving } = useCrmSettingsWorkspace();
const { user } = useAuth();
const { notifyError, notifySuccess, errorText } = useSnackbar();
const invitations = ref<SentWorkspaceInvitation[]>([]);
const loadingMembers = ref(false);
const loadingInvitations = ref(false);
const membersError = ref('');
const invitationsError = ref('');
const withdrawingId = ref('');
const processingMemberId = ref('');
const memberToRemove = ref<CrmWorkspaceMember | null>(null);
const removeDialog = ref(false);
const leaveDialog = ref(false);
const leaving = ref(false);
const inviteDialogOpen = ref(false);
const pendingInvitations = computed(() =>
  invitations.value.filter((invitation) => invitation.status === 'pending'),
);
const usedSlots = computed(() => members.value.length + pendingInvitations.value.length);
let loadVersion = 0;

const refresh = async () => {
  const version = ++loadVersion;
  loadingMembers.value = true;
  membersError.value = '';
  try {
    const result = await props.getWorkspaceMembers(props.workspace.id);
    if (version === loadVersion) members.value = result;
  } catch (error) {
    if (version === loadVersion) {
      membersError.value = error instanceof Error ? error.message : 'Could not load members.';
      members.value = [];
    }
  } finally {
    if (version === loadVersion) loadingMembers.value = false;
  }

  if (version !== loadVersion) return;

  if (!hasWorkspaceAdminAccess(props.workspace.role)) {
    invitations.value = [];
    loadingInvitations.value = false;
    return;
  }

  loadingInvitations.value = true;
  invitationsError.value = '';
  try {
    const result = await props.getSentInvitations(props.workspace.id);
    if (version === loadVersion) invitations.value = result;
  } catch (error) {
    if (version === loadVersion) {
      invitationsError.value =
        error instanceof Error ? error.message : 'Could not load pending invitations.';
      invitations.value = [];
    }
  } finally {
    if (version === loadVersion) loadingInvitations.value = false;
  }
};

watch(
  () => [props.workspace.id, props.workspace.role],
  ([workspaceId, role], previousValues) => {
    if (!previousValues || workspaceId !== previousValues[0]) {
      members.value = [];
      invitations.value = [];
      membersError.value = '';
      invitationsError.value = '';
    }
    if (role === 'member') invitations.value = [];
    void refresh();
  },
  { immediate: true },
);

const withdraw = async (invitationId: string) => {
  withdrawingId.value = invitationId;
  try {
    const withdrawn = await props.withdrawWorkspaceInvitation(invitationId);
    if (!withdrawn) throw new Error('Invitation could not be withdrawn.');
    await refresh();
    notifySuccess('Invitation withdrawn.');
  } catch (error) {
    notifyError(errorText(error, 'Could not withdraw invitation.'));
  } finally {
    withdrawingId.value = '';
  }
};

const changeRole = async (member: CrmWorkspaceMember, role: 'admin' | 'member') => {
  if (member.role === role) return;
  processingMemberId.value = member.userId;
  try {
    if (!(await props.updateWorkspaceMemberRole(props.workspace.id, member.userId, role))) {
      throw new Error('Member permissions could not be updated.');
    }
    await refresh();
    notifySuccess('Member permissions updated.');
  } catch (error) {
    notifyError(errorText(error, 'Could not update member permissions.'));
  } finally {
    processingMemberId.value = '';
  }
};

const removeMember = async () => {
  if (!memberToRemove.value) return;
  const member = memberToRemove.value;
  processingMemberId.value = member.userId;
  try {
    if (!(await props.removeWorkspaceMember(props.workspace.id, member.userId))) {
      throw new Error('Member could not be removed.');
    }
    removeDialog.value = false;
    memberToRemove.value = null;
    await refresh();
    notifySuccess('Member removed.');
  } catch (error) {
    notifyError(errorText(error, 'Could not remove member.'));
  } finally {
    processingMemberId.value = '';
  }
};

const leaveWorkspace = async () => {
  leaving.value = true;
  try {
    if (!(await props.leaveWorkspace(props.workspace.id))) {
      throw new Error('Could not leave workspace.');
    }
    leaveDialog.value = false;
    notifySuccess('You left the workspace.');
    await router.push(routeAfterLeaving.value);
  } catch (error) {
    notifyError(errorText(error, 'Could not leave workspace.'));
  } finally {
    leaving.value = false;
  }
};
</script>

<template>
  <v-card rounded="xl" elevation="0" border>
    <v-card-item>
      <template #prepend>
        <v-avatar color="primary" variant="tonal" rounded="lg">
          <v-icon icon="mdi-account-group-outline" />
        </v-avatar>
      </template>
      <v-card-title>Members</v-card-title>
      <v-card-subtitle>
        {{ members.length }} members · {{ usedSlots }}/{{ memberLimit }} member slots used
      </v-card-subtitle>
      <template #append>
        <div class="d-flex align-center ga-2">
          <v-btn
            v-if="hasWorkspaceAdminAccess(workspace.role)"
            color="primary"
            prepend-icon="mdi-account-plus-outline"
            :disabled="
              loadingMembers ||
              loadingInvitations ||
              !!membersError ||
              !!invitationsError ||
              usedSlots >= memberLimit
            "
            @click="inviteDialogOpen = true"
          >
            Invite member
          </v-btn>
          <v-btn
            icon="mdi-refresh"
            variant="text"
            aria-label="Refresh workspace members and pending invitations"
            :loading="loadingMembers || loadingInvitations"
            @click="refresh"
          />
        </div>
      </template>
    </v-card-item>
    <v-progress-linear v-if="loadingMembers || loadingInvitations" indeterminate color="primary" />

    <v-alert v-if="membersError" type="error" variant="tonal" density="compact" class="mx-4 mb-4">
      {{ membersError }}
    </v-alert>
    <v-list v-if="members.length" lines="two">
      <v-list-item v-for="member in members" :key="member.userId">
        <template #prepend>
          <v-avatar color="primary" variant="tonal">
            {{ member.displayName.slice(0, 1).toUpperCase() }}
          </v-avatar>
        </template>
        <v-list-item-title>{{ member.displayName }}</v-list-item-title>
        <v-list-item-subtitle>{{ member.email || 'Workspace member' }}</v-list-item-subtitle>
        <template #append>
          <div class="d-flex align-center ga-2">
            <v-chip
              v-if="member.role === 'owner' || !hasWorkspaceAdminAccess(workspace.role)"
              color="primary"
              variant="tonal"
              size="small"
              class="text-capitalize"
            >
              {{ member.role }}
            </v-chip>
            <v-select
              v-else
              :model-value="member.role"
              :items="['member', 'admin']"
              label="Permissions"
              density="compact"
              variant="outlined"
              hide-details
              :loading="processingMemberId === member.userId"
              :disabled="!!processingMemberId"
              style="min-width: 145px"
              @update:model-value="changeRole(member, $event)"
            />
            <v-btn
              v-if="
                hasWorkspaceAdminAccess(workspace.role) &&
                member.role !== 'owner' &&
                member.userId !== user?.uid
              "
              icon="mdi-account-remove-outline"
              variant="text"
              color="error"
              size="small"
              :disabled="!!processingMemberId"
              :aria-label="`Remove ${member.displayName} from workspace`"
              @click="
                memberToRemove = member;
                removeDialog = true;
              "
            />
            <v-btn
              v-if="member.userId === user?.uid && workspace.role !== 'owner'"
              variant="text"
              color="error"
              size="small"
              :disabled="leaving"
              @click="leaveDialog = true"
            >
              Leave
            </v-btn>
          </div>
        </template>
      </v-list-item>
    </v-list>
    <v-card-text
      v-else-if="!loadingMembers && !membersError"
      class="text-body-medium text-medium-emphasis"
    >
      No members found.
    </v-card-text>

    <v-divider />

    <div class="d-flex align-center ga-3 px-4 pt-4">
      <div class="text-title-medium font-weight-medium">Pending invitations</div>
      <v-chip v-if="pendingInvitations.length" color="warning" variant="tonal" size="small">
        {{ pendingInvitations.length }}
      </v-chip>
    </div>
    <div class="px-4 pt-1 text-body-medium text-medium-emphasis">
      Pending invitations reserve a member slot.
    </div>

    <template v-if="hasWorkspaceAdminAccess(workspace.role)">
      <v-alert
        v-if="usedSlots >= memberLimit"
        type="warning"
        variant="tonal"
        density="compact"
        class="mx-4 mt-4"
      >
        This workspace has reached its {{ memberLimit }}-member limit. Withdraw a pending invitation
        to free a slot.
      </v-alert>
      <v-alert
        v-if="invitationsError"
        type="error"
        variant="tonal"
        density="compact"
        class="mx-4 mb-4"
      >
        {{ invitationsError }}
      </v-alert>
      <v-list v-if="pendingInvitations.length" lines="two">
        <v-list-item v-for="invitation in pendingInvitations" :key="invitation.id">
          <v-list-item-title>{{ invitation.email }}</v-list-item-title>
          <v-list-item-subtitle>
            Invited as {{ invitation.role }} by {{ invitation.inviterName }}
          </v-list-item-subtitle>
          <template #append>
            <v-btn
              variant="text"
              color="error"
              size="small"
              :loading="withdrawingId === invitation.id"
              :disabled="!!withdrawingId"
              @click="withdraw(invitation.id)"
            >
              Withdraw
            </v-btn>
          </template>
        </v-list-item>
      </v-list>
      <v-card-text
        v-else-if="!loadingInvitations && !invitationsError"
        class="text-body-medium text-medium-emphasis"
      >
        No pending invitations.
      </v-card-text>
    </template>
    <v-card-text v-else class="text-body-medium text-medium-emphasis">
      Workspace admins can view and manage pending invitations.
    </v-card-text>
  </v-card>

  <CrmWorkspaceInviteDialog
    v-model="inviteDialogOpen"
    :workspace-id="workspace.id"
    :workspace-name="workspace.name"
    :members="members"
    :pending-invitations="pendingInvitations"
    :invite-to-workspace="inviteToWorkspace"
    @sent="refresh"
  />

  <v-dialog v-model="removeDialog" max-width="460" :persistent="!!processingMemberId">
    <v-card title="Remove workspace member?" rounded="xl">
      <v-card-text>
        {{ memberToRemove?.displayName }} will lose access to {{ workspace.name }}.
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" :disabled="!!processingMemberId" @click="removeDialog = false">
          Cancel
        </v-btn>
        <v-btn color="error" variant="flat" :loading="!!processingMemberId" @click="removeMember">
          Remove member
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog v-model="leaveDialog" max-width="460" :persistent="leaving">
    <v-card title="Leave workspace?" rounded="xl">
      <v-card-text>
        You will lose access to {{ workspace.name }} and its shared CRM data.
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" :disabled="leaving" @click="leaveDialog = false">Cancel</v-btn>
        <v-btn color="error" variant="flat" :loading="leaving" @click="leaveWorkspace">
          Leave workspace
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
