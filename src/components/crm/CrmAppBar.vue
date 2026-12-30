<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useCrmWorkspaces, type CrmWorkspace } from '@/composables/crm/useCrmWorkspaces';
import CrmAccountMenu from '@/components/crm/CrmAccountMenu.vue';
import CrmWorkspaceAvatar from '@/components/crm/CrmWorkspaceAvatar.vue';

interface Props {
  notificationCount?: number;
}
const props = withDefaults(defineProps<Props>(), { notificationCount: 0 });

const emit = defineEmits<{ toggleNotifications: [] }>();

const route = useRoute();
const router = useRouter();
const { workspaces, loading, createWorkspace } = useCrmWorkspaces();
const createDialog = ref(false);
const newWorkspaceName = ref('');
const creating = ref(false);
const switching = ref(false);
const selectedWorkspaceValue = ref<CrmWorkspace | null>(null);
watch(
  [() => route.params.workspaceId, workspaces],
  ([workspaceId, items]) => {
    if (typeof workspaceId !== 'string') return;
    const workspace = items.find((item) => item.id === workspaceId);
    if (workspace) selectedWorkspaceValue.value = workspace;
  },
  { immediate: true },
);
const selectedWorkspace = computed<CrmWorkspace | null>({
  get: () => selectedWorkspaceValue.value,
  set: (workspace: CrmWorkspace | null) => {
    selectedWorkspaceValue.value = workspace;
    if (workspace) void switchWorkspace(workspace.id);
  },
});
const notificationsLabel = computed(() =>
  props.notificationCount ? `Notifications (${props.notificationCount})` : 'Notifications',
);
const breadcrumbs = computed(() => [
  { title: 'Workspace' },
  { title: String(route.meta.title || 'CRM'), disabled: true },
]);

async function switchWorkspace(id: string) {
  if (!id || id === route.params.workspaceId) return;
  switching.value = true;
  try {
    await router.push({ name: route.name!, params: { ...route.params, workspaceId: id } });
  } finally {
    switching.value = false;
  }
}

const submitWorkspace = async () => {
  if (!newWorkspaceName.value.trim()) return;
  creating.value = true;
  try {
    const workspace = await createWorkspace(newWorkspaceName.value);
    if (workspace) await switchWorkspace(workspace.id);
    newWorkspaceName.value = '';
    createDialog.value = false;
  } finally {
    creating.value = false;
  }
};
</script>

<template>
  <v-app-bar density="compact" flat class="border-b">
    <v-select
      v-if="loading || workspaces.length"
      v-model="selectedWorkspace"
      :items="workspaces"
      item-title="name"
      item-value="id"
      return-object
      label="Loading..."
      density="compact"
      variant="solo-filled"
      single-line
      flat
      hide-details
      :loading="loading"
      :disabled="loading || switching"
      class="workspace-select"
    >
      <template #selection="{ item }">
        <div v-if="item" class="d-flex align-center ga-4">
          <CrmWorkspaceAvatar :seed="item.id" :name="item.name" :size="28" />
          <span>{{ item.name }}</span>
        </div>
      </template>
      <template #item="{ props, item }">
        <v-list-item v-bind="props" :title="item.name">
          <template #prepend>
            <CrmWorkspaceAvatar :seed="item.id" :name="item.name" :size="28" />
          </template>
        </v-list-item>
      </template>
      <template #menu-footer>
        <v-divider />
        <div class="pa-2">
          <v-btn block variant="tonal" prepend-icon="mdi-plus" @click="createDialog = true">
            Create workspace
          </v-btn>
        </div>
      </template>
    </v-select>
    <v-breadcrumbs :items="breadcrumbs" />
    <v-spacer />
    <CrmAccountMenu>
      <template #activator="{ props, user }">
        <v-btn v-bind="props" rounded="lg" :ripple="false" class="py-5 mr-2">
          <template #prepend>
            <v-avatar size="32" color="primary" variant="tonal">
              <v-img v-if="user.photoURL" :src="user.photoURL" :alt="user.displayName || 'User'" />
              <span v-else class="text-label-medium">
                {{ (user.displayName || user.email || 'U').slice(0, 1).toUpperCase() }}
              </span>
            </v-avatar>
          </template>
          <span>{{ user.displayName || 'Your workspace' }}</span>
        </v-btn>
      </template>
    </CrmAccountMenu>
    <!-- Around the button, which would cut the count off at its edge. -->
    <v-badge
      :model-value="notificationCount > 0"
      :content="notificationCount"
      max="99"
      color="primary"
      offset-x="10"
      offset-y="10"
      class="notifications-badge mr-4"
    >
      <v-btn
        :loading="loading"
        icon="mdi-bell-outline"
        :aria-label="notificationsLabel"
        @click="emit('toggleNotifications')"
      />
    </v-badge>
  </v-app-bar>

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

<style scoped>
.workspace-select {
  margin-left: 16px;
  margin-right: 16px;
  max-width: max-content;
  min-width: 260px;
}

/* Clicks on the count reach the button under it. */
.notifications-badge :deep(.v-badge__badge) {
  pointer-events: none;
}
</style>
