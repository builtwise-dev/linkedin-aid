<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import CrmAccountMenu from '@/components/crm/CrmAccountMenu.vue';
import { useCrmWorkspaces } from '@/composables/useCrmWorkspaces';

const emit = defineEmits<{ openCommandPalette: [] }>();
const route = useRoute();
const router = useRouter();
const {
  workspaces,
  invitations,
  activeWorkspaceId,
  createWorkspace,
  inviteToWorkspace,
  acceptInvitation,
} = useCrmWorkspaces();
const createDialog = ref(false);
const inviteDialog = ref(false);
const newWorkspaceName = ref('');
const inviteEmail = ref('');
const inviteRole = ref<'admin' | 'member'>('member');
const inviteError = ref('');
const inviteSuccess = ref('');
const creating = ref(false);
const inviting = ref(false);
const switching = ref(false);
const activeWorkspace = computed(() =>
  workspaces.value.find((item) => item.id === activeWorkspaceId.value),
);

watch(activeWorkspaceId, async (id) => {
  if (!id || id === route.params.workspaceId) return;
  switching.value = true;
  const suffix = route.path.replace(/^\/[^/]+/, '') || '';
  await router.replace(`/${id}${suffix}`);
  switching.value = false;
});

watch(
  [() => route.params.workspaceId, workspaces],
  ([id]) => {
    if (typeof id === 'string' && workspaces.value.some((workspace) => workspace.id === id)) {
      activeWorkspaceId.value = id;
    }
  },
  { immediate: true },
);

const submitWorkspace = async () => {
  if (!newWorkspaceName.value.trim()) return;
  creating.value = true;
  try {
    const workspace = await createWorkspace(newWorkspaceName.value);
    if (workspace) activeWorkspaceId.value = workspace.id;
    newWorkspaceName.value = '';
    createDialog.value = false;
  } finally {
    creating.value = false;
  }
};

const acceptPending = async (invitationId: string) => acceptInvitation(invitationId);

const submitInvite = async () => {
  if (!activeWorkspaceId.value || !inviteEmail.value.trim()) return;
  inviting.value = true;
  inviteError.value = '';
  inviteSuccess.value = '';
  try {
    await inviteToWorkspace(activeWorkspaceId.value, inviteEmail.value, inviteRole.value);
    inviteSuccess.value = `Invitation sent to ${inviteEmail.value.trim()}.`;
    inviteEmail.value = '';
  } catch (error) {
    inviteError.value = error instanceof Error ? error.message : 'Could not send invitation.';
  } finally {
    inviting.value = false;
  }
};

const navigation = [
  {
    groupName: 'Workspace',
    items: [
      { title: 'Home', icon: 'mdi-home-outline', to: '/' },
      { title: 'Calendar', icon: 'mdi-calendar-month-outline', to: '/calendar' },
      { title: 'Tasks', icon: 'mdi-check-circle-outline', to: '/tasks' },
      { title: 'Actions', icon: 'mdi-lightning-bolt-outline', to: '/actions' },
    ],
  },
  {
    groupName: 'Engage',
    items: [
      { title: 'Messaging', icon: 'mdi-message-outline', to: '/messaging' },
      { title: 'Sequences', icon: 'mdi-format-list-numbered', to: '/sequences' },
      { title: 'Workflows', icon: 'mdi-graph-outline', to: '/workflows' },
      { title: 'Activity', icon: 'mdi-timeline-text-outline', to: '/activity' },
    ],
  },
  {
    groupName: 'Data',
    items: [
      { title: 'People', icon: 'mdi-account-multiple-outline', to: '/people' },
      { title: 'Companies', icon: 'mdi-domain', to: '/companies' },
      { title: 'Deals', icon: 'mdi-handshake-outline', to: '/deals' },
      { title: 'Organize', icon: 'mdi-tag-multiple-outline', to: '/organize' },
    ],
  },
  {
    groupName: 'Tools',
    items: [
      { title: 'AI', icon: 'mdi-auto-fix', to: '/ai' },
      { title: 'Plugins', icon: 'mdi-puzzle-outline', to: '/plugins' },
      { title: 'Integrations', icon: 'mdi-connection', to: '/integrations' },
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
        <v-list-item-title class="text-subtitle-1 font-weight-bold">LinkedIn AID</v-list-item-title>
        <v-list-item-subtitle>CRM workspace</v-list-item-subtitle>
      </v-list-item>
      <div class="px-3 pb-2">
        <v-btn
          block
          prepend-icon="mdi-magnify"
          :variant="$vuetify.theme.current.dark ? 'tonal' : undefined"
          class="justify-space-between"
          @click="emit('openCommandPalette')"
        >
          Search CRM
          <template #append>
            <v-hotkey keys="cmd+k" display-mode="icon" platform="auto" />
          </template>
        </v-btn>
      </div>
      <div class="px-3 pb-3">
        <v-select
          v-if="workspaces.length"
          v-model="activeWorkspaceId"
          :items="workspaces"
          item-title="name"
          item-value="id"
          label="Workspace"
          prepend-inner-icon="mdi-domain"
          density="comfortable"
          variant="outlined"
          hide-details
          :disabled="switching"
        />
        <v-btn
          block
          class="mt-2"
          variant="text"
          prepend-icon="mdi-plus"
          @click="createDialog = true"
        >
          Create workspace
        </v-btn>
        <v-btn
          v-if="activeWorkspace?.role === 'admin'"
          block
          variant="text"
          prepend-icon="mdi-account-plus-outline"
          @click="inviteDialog = true"
        >
          Invite member
        </v-btn>
        <v-alert
          v-if="invitations.length"
          class="mt-2"
          density="compact"
          type="info"
          variant="tonal"
        >
          <div class="text-body-2 mb-2">
            {{ invitations.length }} pending invitation{{ invitations.length === 1 ? '' : 's' }}
          </div>
          <div v-for="invitation in invitations" :key="invitation.id" class="text-caption mb-2">
            <strong>{{ invitation.workspaceName }}</strong>
            from {{ invitation.inviterName }}
            <div>{{ invitation.inviterEmail }}</div>
          </div>
          <v-btn
            v-for="invitation in invitations"
            :key="`${invitation.id}-accept`"
            size="small"
            color="primary"
            variant="flat"
            class="mr-1 mb-1"
            @click="acceptPending(invitation.id)"
          >
            Accept {{ invitation.workspaceName }}
          </v-btn>
        </v-alert>
      </div>
      <v-divider />
    </template>

    <v-list v-for="group in navigation" :key="group.groupName" nav>
      <v-list-subheader>{{ group.groupName }}</v-list-subheader>
      <v-list-item
        v-for="item in group.items"
        :key="item.to"
        :to="item.to"
        :prepend-icon="item.icon"
        :title="item.title"
        :lines="false"
        density="comfortable"
        color="primary"
      />
    </v-list>

    <template #append>
      <v-divider />
      <v-list nav>
        <v-list-item
          to="/settings"
          prepend-icon="mdi-cog-outline"
          title="CRM settings"
          :lines="false"
          density="comfortable"
          color="primary"
        />
        <CrmAccountMenu />
      </v-list>
    </template>
  </v-navigation-drawer>
  <v-dialog v-model="createDialog" max-width="420">
    <v-card title="Create workspace">
      <v-card-text>
        <v-text-field
          v-model="newWorkspaceName"
          label="Workspace name"
          autofocus
          @keydown.enter="submitWorkspace"
        />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="createDialog = false">Cancel</v-btn>
        <v-btn
          color="primary"
          :loading="creating"
          :disabled="!newWorkspaceName.trim()"
          @click="submitWorkspace"
        >
          Create
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <v-dialog v-model="inviteDialog" max-width="440">
    <v-card title="Invite to workspace">
      <v-card-text>
        <p class="text-body-2 mb-4">
          Invite someone to {{ activeWorkspace?.name }}. They’ll see the invitation and inviter
          before accepting.
        </p>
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
        <v-alert v-if="inviteError" type="error" density="compact" variant="tonal">
          {{ inviteError }}
        </v-alert>
        <v-alert v-if="inviteSuccess" type="success" density="compact" variant="tonal">
          {{ inviteSuccess }}
        </v-alert>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="inviteDialog = false">Close</v-btn>
        <v-btn
          color="primary"
          :loading="inviting"
          :disabled="!inviteEmail.trim()"
          @click="submitInvite"
        >
          Send invitation
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
