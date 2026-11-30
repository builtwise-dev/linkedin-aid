<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useCrmWorkspaces } from '@/composables/useCrmWorkspaces';

const route = useRoute();
const router = useRouter();
const { workspaces, createWorkspace } = useCrmWorkspaces();
const createDialog = ref(false);
const newWorkspaceName = ref('');
const creating = ref(false);
const createError = ref('');

const submitWorkspace = async () => {
  const name = newWorkspaceName.value.trim();
  if (!name) return;

  creating.value = true;
  createError.value = '';
  try {
    const workspace = await createWorkspace(name);
    if (!workspace) throw new Error('Workspace could not be created.');
    createDialog.value = false;
    newWorkspaceName.value = '';
    await router.push(`/settings/workspaces/${workspace.id}`);
  } catch (error) {
    createError.value = error instanceof Error ? error.message : 'Could not create workspace.';
  } finally {
    creating.value = false;
  }
};
</script>

<template>
  <v-navigation-drawer permanent width="252" color="surface" class="workspace-settings-drawer">
    <v-list nav>
      <div class="d-flex align-center justify-space-between px-2">
        <v-list-subheader>Workspaces</v-list-subheader>
        <v-btn
          size="small"
          variant="tonal"
          prepend-icon="mdi-plus"
          aria-label="Create workspace"
          @click="createDialog = true"
        >
          Add
        </v-btn>
      </div>
      <v-list-item
        v-for="workspace in workspaces"
        :key="workspace.id"
        :to="`/settings/workspaces/${workspace.id}`"
        prepend-icon="mdi-domain"
        :title="workspace.name"
        :active="route.params.id === workspace.id"
        color="primary"
      />
      <v-list-item
        v-if="!workspaces.length"
        title="No workspaces yet"
        subtitle="Create one to get started"
        prepend-icon="mdi-information-outline"
        disabled
      />
    </v-list>
  </v-navigation-drawer>

  <router-view />

  <v-dialog v-model="createDialog" max-width="480">
    <v-card title="Create workspace" rounded="xl">
      <v-card-text>
        <p class="text-body-2 text-medium-emphasis mb-4">
          Workspaces keep your CRM data and team access organized.
        </p>
        <v-text-field
          v-model="newWorkspaceName"
          label="Workspace name"
          autofocus
          maxlength="80"
          @keydown.enter="submitWorkspace"
        />
        <v-alert v-if="createError" type="error" variant="tonal" density="compact">
          {{ createError }}
        </v-alert>
      </v-card-text>
      <v-card-actions class="px-6 pb-5">
        <v-spacer />
        <v-btn variant="text" @click="createDialog = false">Cancel</v-btn>
        <v-btn
          color="primary"
          variant="flat"
          :loading="creating"
          :disabled="!newWorkspaceName.trim()"
          @click="submitWorkspace"
        >
          Create workspace
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.workspace-settings-drawer {
  border-right: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
</style>
