<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import { useCrmWorkspaces } from '@/composables/useCrmWorkspaces';
import CrmWorkspaceAvatar from '@/components/crm/CrmWorkspaceAvatar.vue';

const router = useRouter();
const { workspaces, loading, createWorkspace } = useCrmWorkspaces();
const createDialog = ref(false);
const newWorkspaceName = ref('');
const creating = ref(false);
const createError = ref('');

const submitWorkspace = async () => {
  const name = newWorkspaceName.value.trim();
  if (!name || creating.value) return;

  creating.value = true;
  createError.value = '';
  try {
    const workspace = await createWorkspace(name);
    if (!workspace) throw new Error('Workspace could not be created.');
    createDialog.value = false;
    newWorkspaceName.value = '';
    await router.push({ name: 'crm-settings-workspace-detail', params: { id: workspace.id } });
  } catch (error) {
    createError.value = error instanceof Error ? error.message : 'Could not create workspace.';
  } finally {
    creating.value = false;
  }
};
</script>

<template>
  <v-container>
    <CrmPageHeading
      eyebrow="CRM SETTINGS"
      title="Workspaces"
      description="Choose a workspace to manage its members and invitations, or create a new workspace."
    >
      <template #actions>
        <v-btn
          v-if="workspaces.length"
          color="primary"
          prepend-icon="mdi-plus"
          @click="createDialog = true"
        >
          Create workspace
        </v-btn>
      </template>
    </CrmPageHeading>

    <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-4" />

    <v-card rounded="xl" elevation="0" border>
      <v-list v-if="workspaces.length" lines="two" nav>
        <v-list-subheader>Your workspaces</v-list-subheader>
        <v-list-item
          v-for="workspace in workspaces"
          :key="workspace.id"
          :to="{ name: 'crm-settings-workspace-detail', params: { id: workspace.id } }"
          :title="workspace.name"
          :subtitle="`Your role: ${workspace.role}`"
          append-icon="mdi-chevron-right"
        >
          <template #prepend>
            <CrmWorkspaceAvatar :seed="workspace.id" :name="workspace.name" :size="36" />
          </template>
        </v-list-item>
      </v-list>
      <v-card-text v-else-if="!loading" class="py-10 text-center">
        <v-avatar color="primary" variant="tonal" size="56" class="mb-4">
          <v-icon icon="mdi-account-group-outline" size="28" />
        </v-avatar>
        <div class="text-h6 mb-2">No workspaces yet</div>
        <p class="text-body-2 text-medium-emphasis">
          Create a workspace to organize CRM data and invite teammates.
        </p>
        <v-btn
          color="primary"
          variant="tonal"
          prepend-icon="mdi-plus"
          class="mt-4"
          @click="createDialog = true"
        >
          Create workspace
        </v-btn>
      </v-card-text>
    </v-card>
  </v-container>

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
