<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import { useCrmWorkspaces, type SentWorkspaceInvitation } from '@/composables/useCrmWorkspaces';

const {
  workspaces,
  invitations,
  activeWorkspaceId,
  loading,
  inviteToWorkspace,
  withdrawWorkspaceInvitation,
  acceptInvitation,
  getSentInvitations,
} = useCrmWorkspaces();
const route = useRoute();
const workspaceId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const activeWorkspace = computed(() =>
  workspaces.value.find((workspace) => workspace.id === workspaceId.value),
);
const inviteEmail = ref('');
const inviteRole = ref<'admin' | 'member'>('member');
const inviteError = ref('');
const inviteSuccess = ref('');
const inviting = ref(false);
const acceptingInvitationId = ref('');
const sentInvitations = ref<SentWorkspaceInvitation[]>([]);
const loadingSentInvitations = ref(false);
const sentInvitationsError = ref('');
const withdrawingInvitationId = ref('');
const withdrawError = ref('');
let invitationLoadVersion = 0;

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

watch(
  [workspaceId, activeWorkspace],
  ([id, workspace]) => {
    if (id) activeWorkspaceId.value = id;
    if (id && workspace?.role === 'admin') void loadSentInvitations(id);
    else {
      invitationLoadVersion++;
      sentInvitations.value = [];
      loadingSentInvitations.value = false;
    }
  },
  { immediate: true },
);

const submitInvite = async () => {
  if (!workspaceId.value || !inviteEmail.value.trim()) return;

  inviting.value = true;
  inviteError.value = '';
  inviteSuccess.value = '';
  try {
    await inviteToWorkspace(workspaceId.value, inviteEmail.value.trim(), inviteRole.value);
    inviteSuccess.value = `Invitation sent to ${inviteEmail.value.trim()}.`;
    inviteEmail.value = '';
    await loadSentInvitations(workspaceId.value);
  } catch (error) {
    inviteError.value = error instanceof Error ? error.message : 'Could not send invitation.';
  } finally {
    inviting.value = false;
  }
};

const acceptPending = async (invitationId: string) => {
  acceptingInvitationId.value = invitationId;
  try {
    await acceptInvitation(invitationId);
  } finally {
    acceptingInvitationId.value = '';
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
      eyebrow="CRM SETTINGS"
      title="Workspace members"
      description="Invite teammates to your active workspace and review invitations sent to you."
    />

    <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-4" />

    <v-row>
      <v-col cols="12" lg="6">
        <v-card rounded="xl" elevation="0" border height="100%">
          <v-card-item>
            <template #prepend>
              <v-avatar color="primary" variant="tonal" rounded="lg">
                <v-icon icon="mdi-account-multiple-outline" />
              </v-avatar>
            </template>
            <v-card-title>Active workspace</v-card-title>
            <v-card-subtitle>Member access and invitations</v-card-subtitle>
          </v-card-item>
          <v-card-text>
            <div v-if="activeWorkspace" class="d-flex align-center justify-space-between ga-4">
              <div>
                <div class="text-body-1 font-weight-medium">{{ activeWorkspace.name }}</div>
                <div class="text-body-2 text-medium-emphasis">
                  Your role: {{ activeWorkspace.role }}
                </div>
              </div>
              <v-chip color="primary" variant="tonal" class="text-capitalize">
                {{ activeWorkspace.role }}
              </v-chip>
            </div>
            <div v-else class="text-body-2 text-medium-emphasis">
              Choose a workspace in the CRM navigation to manage its members.
            </div>
          </v-card-text>
        </v-card>
      </v-col>

      <v-col cols="12" lg="6">
        <v-card rounded="xl" elevation="0" border height="100%">
          <v-card-item>
            <template #prepend>
              <v-avatar color="primary" variant="tonal" rounded="lg">
                <v-icon icon="mdi-account-plus-outline" />
              </v-avatar>
            </template>
            <v-card-title>Invite a member</v-card-title>
            <v-card-subtitle>
              Invite someone to {{ activeWorkspace?.name || 'this workspace' }}
            </v-card-subtitle>
          </v-card-item>
          <v-card-text>
            <template v-if="activeWorkspace?.role === 'admin'">
              <v-text-field
                v-model="inviteEmail"
                label="Email address"
                type="email"
                autocomplete="email"
              />
              <v-select
                v-model="inviteRole"
                :items="[
                  { title: 'Member', value: 'member' },
                  { title: 'Admin', value: 'admin' },
                ]"
                label="Role"
              />
              <v-alert
                v-if="inviteError"
                type="error"
                density="compact"
                variant="tonal"
                class="mb-3"
              >
                {{ inviteError }}
              </v-alert>
              <v-alert
                v-if="inviteSuccess"
                type="success"
                density="compact"
                variant="tonal"
                class="mb-3"
              >
                {{ inviteSuccess }}
              </v-alert>
              <v-btn
                color="primary"
                :loading="inviting"
                :disabled="!inviteEmail.trim()"
                prepend-icon="mdi-send-outline"
                @click="submitInvite"
              >
                Send invitation
              </v-btn>
            </template>
            <v-alert v-else-if="activeWorkspace" type="info" variant="tonal">
              Workspace admins can invite new members.
            </v-alert>
            <div v-else class="text-body-2 text-medium-emphasis">
              Select a workspace to invite a member.
            </div>
          </v-card-text>
        </v-card>
      </v-col>

      <v-col cols="12">
        <v-card
          v-if="activeWorkspace?.role === 'admin'"
          rounded="xl"
          elevation="0"
          border
          class="mb-6"
        >
          <v-card-item>
            <template #prepend>
              <v-avatar color="primary" variant="tonal" rounded="lg">
                <v-icon icon="mdi-email-fast-outline" />
              </v-avatar>
            </template>
            <v-card-title>Invitations sent</v-card-title>
            <v-card-subtitle>People invited to {{ activeWorkspace.name }}</v-card-subtitle>
            <template #append>
              <v-btn
                icon="mdi-refresh"
                variant="text"
                aria-label="Refresh sent invitations"
                :loading="loadingSentInvitations"
                @click="loadSentInvitations(workspaceId)"
              />
            </template>
          </v-card-item>
          <v-progress-linear v-if="loadingSentInvitations" indeterminate color="primary" />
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
          <v-list v-else-if="sentInvitations.length" lines="two">
            <v-list-item v-for="invitation in sentInvitations" :key="invitation.id">
              <v-list-item-title>{{ invitation.email }}</v-list-item-title>
              <v-list-item-subtitle>
                Invited as {{ invitation.role }} by {{ invitation.inviterName }}
              </v-list-item-subtitle>
              <template #append>
                <div class="d-flex align-center ga-2">
                  <v-chip
                    :color="invitation.status === 'accepted' ? 'success' : 'warning'"
                    variant="tonal"
                    class="text-capitalize"
                  >
                    {{ invitation.status }}
                  </v-chip>
                  <v-btn
                    v-if="invitation.status === 'pending'"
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
          <v-card-text v-else-if="!loadingSentInvitations" class="text-body-2 text-medium-emphasis">
            No invitations have been sent from this workspace.
          </v-card-text>
        </v-card>

        <v-card rounded="xl" elevation="0" border>
          <v-card-item>
            <template #prepend>
              <v-avatar color="secondary" variant="tonal" rounded="lg">
                <v-icon icon="mdi-email-outline" />
              </v-avatar>
            </template>
            <v-card-title>Pending invitations</v-card-title>
            <v-card-subtitle>Invitations sent to your account</v-card-subtitle>
          </v-card-item>
          <v-list v-if="invitations.length" lines="two">
            <v-list-item v-for="invitation in invitations" :key="invitation.id">
              <v-list-item-title>{{ invitation.workspaceName }}</v-list-item-title>
              <v-list-item-subtitle>
                Invited as {{ invitation.role }} by {{ invitation.inviterName }}
                <span v-if="invitation.inviterEmail">({{ invitation.inviterEmail }})</span>
              </v-list-item-subtitle>
              <template #append>
                <v-btn
                  color="primary"
                  variant="tonal"
                  :loading="acceptingInvitationId === invitation.id"
                  @click="acceptPending(invitation.id)"
                >
                  Accept
                </v-btn>
              </template>
            </v-list-item>
          </v-list>
          <v-card-text v-else class="text-body-2 text-medium-emphasis">
            You have no pending invitations.
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
</template>
