<script setup lang="ts">
import { ref, watch } from 'vue';
import { hasWorkspaceAdminAccess, type CrmWorkspace } from '@/composables/useCrmWorkspaces';

const props = defineProps<{
  workspace: CrmWorkspace;
  updateWorkspaceName: (workspaceId: string, name: string) => Promise<CrmWorkspace | undefined>;
}>();
const name = ref(props.workspace.name);
const saving = ref(false);
const error = ref('');
const saved = ref(false);

watch(
  () => props.workspace.name,
  (workspaceName) => {
    name.value = workspaceName;
  },
);

const saveName = async () => {
  const normalizedName = name.value.trim();
  if (!normalizedName || normalizedName === props.workspace.name || saving.value) return;

  saving.value = true;
  error.value = '';
  try {
    const updated = await props.updateWorkspaceName(props.workspace.id, normalizedName);
    if (!updated) throw new Error('Workspace name could not be updated.');
    name.value = updated.name;
    saved.value = true;
  } catch (saveError) {
    error.value =
      saveError instanceof Error ? saveError.message : 'Could not update workspace name.';
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <v-card rounded="xl" elevation="0" border>
    <v-card-item>
      <template #prepend>
        <v-avatar color="primary" variant="tonal" rounded="lg">
          <v-icon icon="mdi-domain" />
        </v-avatar>
      </template>
      <v-card-title>Workspace details</v-card-title>
      <v-card-subtitle>Update the name shown to workspace members</v-card-subtitle>
    </v-card-item>
    <v-card-text>
      <div class="d-flex flex-column flex-sm-row align-start ga-3">
        <v-text-field
          v-model="name"
          label="Workspace name"
          variant="outlined"
          maxlength="80"
          counter="80"
          hide-details="auto"
          class="flex-grow-1 w-100"
          :disabled="!hasWorkspaceAdminAccess(workspace.role) || saving"
          @keydown.enter="saveName"
        />
        <v-btn
          color="primary"
          variant="tonal"
          prepend-icon="mdi-content-save-outline"
          :loading="saving"
          :disabled="
            !hasWorkspaceAdminAccess(workspace.role) ||
            !name.trim() ||
            name.trim() === workspace.name
          "
          class="mt-sm-1"
          @click="saveName"
        >
          Save name
        </v-btn>
      </div>
      <v-alert v-if="error" type="error" variant="tonal" density="compact" class="mt-3">
        {{ error }}
      </v-alert>
      <div class="d-flex align-center ga-2 mt-4">
        <span class="text-body-2 text-medium-emphasis">Your role:</span>
        <v-chip color="primary" variant="tonal" size="small" class="text-capitalize">
          {{ workspace.role }}
        </v-chip>
        <span
          v-if="!hasWorkspaceAdminAccess(workspace.role)"
          class="text-body-2 text-medium-emphasis"
        >
          Only the owner or a workspace admin can change its name.
        </span>
      </div>
    </v-card-text>
  </v-card>

  <v-snackbar v-model="saved" color="success" timeout="5000">Workspace name updated.</v-snackbar>
</template>
