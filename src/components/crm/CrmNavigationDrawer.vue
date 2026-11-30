<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import CrmAccountMenu from '@/components/crm/CrmAccountMenu.vue';
import { useCrmWorkspaces } from '@/composables/useCrmWorkspaces';

const emit = defineEmits<{ openCommandPalette: [] }>();
const route = useRoute();
const router = useRouter();
const { workspaces, activeWorkspaceId, createWorkspace } = useCrmWorkspaces();
const createDialog = ref(false);
const newWorkspaceName = ref('');
const creating = ref(false);
const switching = ref(false);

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
      <div class="pa-3">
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
        >
          <template #append-item>
            <v-divider />
            <div class="pt-2 px-2">
              <v-btn
                block
                variant="tonal"
                prepend-icon="mdi-plus"
                @click="createDialog = true"
              >
                Create workspace
              </v-btn>
            </div>
          </template>
        </v-select>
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
</template>
