<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import {
  useCrmWorkspaces,
  type CrmWorkspaceMember,
  type SentWorkspaceInvitation,
} from '@/composables/useCrmWorkspaces';

const workspaceMemberLimit = 100;
const {
  workspaces,
  activeWorkspaceId,
  loading,
  inviteToWorkspace,
  withdrawWorkspaceInvitation,
  getSentInvitations,
  updateWorkspaceName,
  getWorkspaceMembers,
} = useCrmWorkspaces();
const route = useRoute();
const workspaceId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const activeWorkspace = computed(() =>
  workspaces.value.find((workspace) => workspace.id === workspaceId.value),
);
const workspaceName = ref('');
const savingWorkspaceName = ref(false);
const workspaceNameError = ref('');
const workspaceNameSavedVisible = ref(false);
const inviteEmail = ref('');
const inviteRole = ref<'admin' | 'member'>('member');
const inviteDialog = ref(false);
const inviteError = ref('');
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const inviteEmailValid = computed(() => emailPattern.test(inviteEmail.value.trim()));
const inviteEmailRules = [
  (value: string) => !!value.trim() || 'Email address is required.',
  (value: string) =>
    !value.trim() || emailPattern.test(value.trim()) || 'Enter a valid email address.',
];
const inviteSuccess = ref('');
const inviteSuccessVisible = ref(false);
const inviting = ref(false);
const sentInvitations = ref<SentWorkspaceInvitation[]>([]);
const loadingSentInvitations = ref(false);
const sentInvitationsError = ref('');
const members = ref<CrmWorkspaceMember[]>([]);
const loadingMembers = ref(false);
const membersError = ref('');
const pendingSentInvitations = computed(() =>
  sentInvitations.value.filter((invitation) => invitation.status === 'pending'),
);
const workspaceSlotsUsed = computed(
  () => members.value.length + pendingSentInvitations.value.length,
);
const withdrawingInvitationId = ref('');
const withdrawError = ref('');
const openInviteDialog = () => {
  inviteError.value = '';
  inviteDialog.value = true;
};
let invitationLoadVersion = 0;
let memberLoadVersion = 0;

watch(
  activeWorkspace,
  (workspace) => {
    workspaceName.value = workspace?.name ?? '';
  },
  { immediate: true },
);

const loadSentInvitations = async (workspaceId: string) => {
  const version = ++invitationLoadVersion;
  loadingSentInvitations.value = true;
  sentInvitationsError.value = '';
  try {
    const result = await getSentInvitations(workspaceId);
    if (version === invitationLoadVersion) sentInvitations.value = result;
  } catch (error) {
    if (version === invitationLoadVersion) {
      sentInvitationsError.value =
        error instanceof Error ? error.message : 'Could not load workspace invitations.';
      sentInvitations.value = [];
    }
  } finally {
    if (version === invitationLoadVersion) loadingSentInvitations.value = false;
  }
};

const loadMembers = async (workspaceId: string) => {
  const version = ++memberLoadVersion;
  loadingMembers.value = true;
  membersError.value = '';
  try {
    const result = await getWorkspaceMembers(workspaceId);
    if (version === memberLoadVersion) members.value = result;
  } catch (error) {
    if (version === memberLoadVersion) {
      membersError.value = error instanceof Error ? error.message : 'Could not load members.';
      members.value = [];
    }
  } finally {
    if (version === memberLoadVersion) loadingMembers.value = false;
  }
};

const refreshWorkspacePeople = (id: string) => {
  void loadMembers(id);
  if (activeWorkspace.value?.role === 'admin') void loadSentInvitations(id);
};

watch(
  [workspaceId, activeWorkspace],
  ([id, workspace]) => {
    if (id) activeWorkspaceId.value = id;
    if (id) {
      void loadMembers(id);
      if (workspace?.role === 'admin') void loadSentInvitations(id);
      else {
        invitationLoadVersion++;
        sentInvitations.value = [];
        loadingSentInvitations.value = false;
      }
    } else {
      invitationLoadVersion++;
      memberLoadVersion++;
      sentInvitations.value = [];
      members.value = [];
      loadingSentInvitations.value = false;
      loadingMembers.value = false;
    }
  },
  { immediate: true },
);

const submitInvite = async () => {
  if (!workspaceId.value || inviting.value) return;
  if (!inviteEmailValid.value) {
    inviteError.value = inviteEmail.value.trim()
      ? 'Enter a valid email address.'
      : 'Email address is required.';
    return;
  }

  inviting.value = true;
  inviteError.value = '';
  inviteSuccess.value = '';
  try {
    await inviteToWorkspace(workspaceId.value, inviteEmail.value.trim(), inviteRole.value);
    inviteSuccess.value = `Invitation sent to ${inviteEmail.value.trim()}.`;
    inviteSuccessVisible.value = true;
    inviteEmail.value = '';
    inviteDialog.value = false;
    await loadSentInvitations(workspaceId.value);
  } catch (error) {
    inviteError.value = error instanceof Error ? error.message : 'Could not send invitation.';
  } finally {
    inviting.value = false;
  }
};

const saveWorkspaceName = async () => {
  const name = workspaceName.value.trim();
  if (!workspaceId.value || !name || savingWorkspaceName.value) return;

  savingWorkspaceName.value = true;
  workspaceNameError.value = '';
  try {
    const updatedWorkspace = await updateWorkspaceName(workspaceId.value, name);
    if (!updatedWorkspace) throw new Error('Workspace name could not be updated.');
    workspaceName.value = updatedWorkspace.name;
    workspaceNameSavedVisible.value = true;
  } catch (error) {
    workspaceNameError.value =
      error instanceof Error ? error.message : 'Could not update workspace name.';
  } finally {
    savingWorkspaceName.value = false;
  }
};

const withdrawPending = async (invitationId: string) => {
  withdrawingInvitationId.value = invitationId;
  withdrawError.value = '';
  try {
    const withdrawn = await withdrawWorkspaceInvitation(invitationId);
    if (!withdrawn) throw new Error('Invitation could not be withdrawn.');
    await loadSentInvitations(workspaceId.value);
  } catch (error) {
    withdrawError.value = error instanceof Error ? error.message : 'Could not withdraw invitation.';
  } finally {
    withdrawingInvitationId.value = '';
  }
};
</script>

<template>
  <v-container>
    <CrmPageHeading
      :title="activeWorkspace?.name || 'Workspace'"
      eyebrow="CRM SETTINGS"
      description="Manage workspace settings, its members, and invitations."
    >
      <template #actions>
        <v-btn
          v-if="activeWorkspace?.role === 'admin'"
          color="primary"
          prepend-icon="mdi-account-plus-outline"
          :disabled="
            loadingMembers || loadingSentInvitations || workspaceSlotsUsed >= workspaceMemberLimit
          "
          @click="openInviteDialog"
        >
          Invite member
        </v-btn>
      </template>
    </CrmPageHeading>

    <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-4" />

    <v-row>
      <v-col cols="12">
        <v-card rounded="xl" elevation="0" border height="100%">
          <v-card-item>
            <template #prepend>
              <v-avatar color="primary" variant="tonal" rounded="lg">
                <v-icon icon="mdi-account-multiple-outline" />
              </v-avatar>
            </template>
            <v-card-title>Workspace details</v-card-title>
            <v-card-subtitle>Update the name shown to workspace members</v-card-subtitle>
          </v-card-item>
          <v-card-text>
            <template v-if="activeWorkspace">
              <div class="d-flex flex-column flex-sm-row align-start ga-3">
                <v-text-field
                  v-model="workspaceName"
                  label="Workspace name"
                  variant="outlined"
                  maxlength="80"
                  counter="80"
                  hide-details="auto"
                  class="flex-grow-1 w-100"
                  :disabled="activeWorkspace.role !== 'admin' || savingWorkspaceName"
                  @keydown.enter="saveWorkspaceName"
                />
                <v-btn
                  color="primary"
                  variant="tonal"
                  prepend-icon="mdi-content-save-outline"
                  :loading="savingWorkspaceName"
                  :disabled="
                    activeWorkspace.role !== 'admin' ||
                    !workspaceName.trim() ||
                    workspaceName.trim() === activeWorkspace.name
                  "
                  class="mt-sm-1"
                  @click="saveWorkspaceName"
                >
                  Save name
                </v-btn>
              </div>
              <v-alert
                v-if="workspaceNameError"
                type="error"
                variant="tonal"
                density="compact"
                class="mt-3"
              >
                {{ workspaceNameError }}
              </v-alert>
              <div class="d-flex align-center ga-2 mt-4">
                <span class="text-body-2 text-medium-emphasis">Your role:</span>
                <v-chip color="primary" variant="tonal" size="small" class="text-capitalize">
                  {{ activeWorkspace.role }}
                </v-chip>
                <span
                  v-if="activeWorkspace.role !== 'admin'"
                  class="text-body-2 text-medium-emphasis"
                >
                  Only workspace admins can change its name.
                </span>
              </div>
            </template>
            <div v-else class="text-body-2 text-medium-emphasis">
              Choose a workspace in the CRM navigation to manage its members.
            </div>
          </v-card-text>
        </v-card>
      </v-col>

      <v-col cols="12">
        <v-card v-if="activeWorkspace" rounded="xl" elevation="0" border>
          <v-card-item>
            <template #prepend>
              <v-avatar color="primary" variant="tonal" rounded="lg">
                <v-icon icon="mdi-account-group-outline" />
              </v-avatar>
            </template>
            <v-card-title>Members</v-card-title>
            <v-card-subtitle>
              {{ members.length }} members · {{ workspaceSlotsUsed }}/{{ workspaceMemberLimit }}
              member slots used
            </v-card-subtitle>
            <template #append>
              <v-btn
                icon="mdi-refresh"
                variant="text"
                aria-label="Refresh workspace members and pending invitations"
                :loading="loadingMembers || loadingSentInvitations"
                @click="refreshWorkspacePeople(workspaceId)"
              />
            </template>
          </v-card-item>
          <v-progress-linear
            v-if="loadingMembers || (activeWorkspace.role === 'admin' && loadingSentInvitations)"
            indeterminate
            color="primary"
          />
          <v-alert
            v-if="membersError"
            type="error"
            variant="tonal"
            density="compact"
            class="mx-4 mb-4"
          >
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
              <v-list-item-subtitle>
                {{ member.email || 'Workspace member' }}
              </v-list-item-subtitle>
              <template #append>
                <v-chip color="primary" variant="tonal" size="small" class="text-capitalize">
                  {{ member.role }}
                </v-chip>
              </template>
            </v-list-item>
          </v-list>
          <v-card-text
            v-else-if="!loadingMembers && !membersError"
            class="text-body-2 text-medium-emphasis"
          >
            No members found.
          </v-card-text>

          <v-divider />

          <div class="d-flex align-center ga-3 px-4 pt-4">
            <div class="text-subtitle-1 font-weight-medium">Pending invitations</div>
            <v-chip
              v-if="pendingSentInvitations.length"
              color="warning"
              variant="tonal"
              size="small"
            >
              {{ pendingSentInvitations.length }}
            </v-chip>
          </div>
          <div class="px-4 pt-1 text-body-2 text-medium-emphasis">
            Pending invitations reserve a member slot.
          </div>

          <template v-if="activeWorkspace.role === 'admin'">
            <v-alert
              v-if="workspaceSlotsUsed >= workspaceMemberLimit"
              type="warning"
              variant="tonal"
              density="compact"
              class="mx-4 mt-4"
            >
              This workspace has reached its {{ workspaceMemberLimit }}-member limit. Withdraw a
              pending invitation to free a slot.
            </v-alert>
            <v-alert
              v-if="sentInvitationsError"
              type="error"
              variant="tonal"
              density="compact"
              class="mx-4 mb-4"
            >
              {{ sentInvitationsError }}
            </v-alert>
            <v-alert
              v-if="withdrawError"
              type="error"
              variant="tonal"
              density="compact"
              class="mx-4 mb-4"
            >
              {{ withdrawError }}
            </v-alert>
            <v-list v-if="pendingSentInvitations.length" lines="two">
              <v-list-item v-for="invitation in pendingSentInvitations" :key="invitation.id">
                <v-list-item-title>{{ invitation.email }}</v-list-item-title>
                <v-list-item-subtitle>
                  Invited as {{ invitation.role }} by {{ invitation.inviterName }}
                </v-list-item-subtitle>
                <template #append>
                  <div class="d-flex align-center ga-2">
                    <v-btn
                      variant="text"
                      color="error"
                      size="small"
                      :loading="withdrawingInvitationId === invitation.id"
                      :disabled="!!withdrawingInvitationId"
                      @click="withdrawPending(invitation.id)"
                    >
                      Withdraw
                    </v-btn>
                  </div>
                </template>
              </v-list-item>
            </v-list>
            <v-card-text
              v-else-if="!loadingSentInvitations && !sentInvitationsError"
              class="text-body-2 text-medium-emphasis"
            >
              No pending invitations.
            </v-card-text>
          </template>
          <v-card-text v-else class="text-body-2 text-medium-emphasis">
            Workspace admins can view and manage pending invitations.
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
  </v-container>

  <v-dialog v-model="inviteDialog" max-width="520">
    <v-card rounded="xl">
      <v-card-title class="pt-6 px-6">Invite a member</v-card-title>
      <v-card-subtitle class="px-6">
        Invite someone to {{ activeWorkspace?.name || 'this workspace' }}.
      </v-card-subtitle>
      <v-card-text class="px-6 pt-5">
        <v-text-field
          v-model="inviteEmail"
          label="Email address"
          type="email"
          autocomplete="email"
          autofocus
          :rules="inviteEmailRules"
          validate-on="blur"
          @update:model-value="inviteError = ''"
          @keydown.enter="submitInvite"
        />
        <v-select
          v-model="inviteRole"
          :items="[
            { title: 'Member', value: 'member' },
            { title: 'Admin', value: 'admin' },
          ]"
          label="Role"
          class="mt-2"
        />
        <v-alert v-if="inviteError" type="error" density="compact" variant="tonal">
          {{ inviteError }}
        </v-alert>
      </v-card-text>
      <v-card-actions class="px-6 pb-5">
        <v-spacer />
        <v-btn variant="text" :disabled="inviting" @click="inviteDialog = false">Cancel</v-btn>
        <v-btn
          color="primary"
          :loading="inviting"
          :disabled="!inviteEmailValid || inviting"
          prepend-icon="mdi-send-outline"
          @click="submitInvite"
        >
          Send invitation
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-snackbar v-model="inviteSuccessVisible" color="success" timeout="5000">
    {{ inviteSuccess }}
  </v-snackbar>

  <v-snackbar v-model="workspaceNameSavedVisible" color="success" timeout="5000">
    Workspace name updated.
  </v-snackbar>
</template>
