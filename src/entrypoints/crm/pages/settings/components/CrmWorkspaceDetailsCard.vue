<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { hasWorkspaceAdminAccess, type CrmWorkspace } from '@/composables/crm/useCrmWorkspaces';
import CrmWorkspaceAvatar from '@/components/crm/CrmWorkspaceAvatar.vue';
import { useCrmSettingsWorkspace } from '@/composables/crm/useCrmSettingsWorkspace';
import { useSnackbar } from '@/composables/useSnackbar';

const props = defineProps<{
  workspace: CrmWorkspace;
  updateWorkspaceName: (workspaceId: string, name: string) => Promise<CrmWorkspace | undefined>;
  deleteWorkspace: (workspaceId: string) => Promise<boolean>;
  ownedWorkspaceCount: number;
}>();
const router = useRouter();
const { routeAfterLeaving } = useCrmSettingsWorkspace();
const { notifyError, notifySuccess, errorText } = useSnackbar();
const name = ref(props.workspace.name);
const saving = ref(false);
const deleteDialog = ref(false);
const deleting = ref(false);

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
  try {
    const updated = await props.updateWorkspaceName(props.workspace.id, normalizedName);
    if (!updated) throw new Error('Workspace name could not be updated.');
    name.value = updated.name;
    notifySuccess('Workspace name updated.');
  } catch (saveError) {
    notifyError(errorText(saveError, 'Could not update workspace name.'));
  } finally {
    saving.value = false;
  }
};

const removeWorkspace = async () => {
  if (deleting.value) return;
  deleting.value = true;
  try {
    if (!(await props.deleteWorkspace(props.workspace.id))) {
      throw new Error('Workspace could not be deleted.');
    }
    deleteDialog.value = false;
    notifySuccess('Workspace deleted.');
    await router.push(routeAfterLeaving.value);
  } catch (deleteError) {
    notifyError(errorText(deleteError, 'Could not delete workspace.'));
  } finally {
    deleting.value = false;
  }
};
</script>

<template>
  <v-card rounded="xl" elevation="0" border>
    <v-card-item>
      <template #prepend>
        <CrmWorkspaceAvatar :seed="workspace.id" :name="workspace.name" :size="40" tile />
      </template>
      <v-card-title>Workspace details</v-card-title>
      <v-card-subtitle>Update the name shown to workspace members</v-card-subtitle>
    </v-card-item>
    <v-card-text>
      <div class="d-flex flex-column flex-sm-row align-start ga-3 pt-4">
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
      <div class="d-flex align-center ga-2 mt-4">
        <span class="text-body-medium text-medium-emphasis">Your role:</span>
        <v-chip color="primary" variant="tonal" size="small" class="text-capitalize">
          {{ workspace.role }}
        </v-chip>
        <span
          v-if="!hasWorkspaceAdminAccess(workspace.role)"
          class="text-body-medium text-medium-emphasis"
        >
          Only the owner or a workspace admin can change its name.
        </span>
      </div>
      <v-divider class="my-5" />
      <div class="d-flex flex-column flex-sm-row align-sm-center justify-space-between ga-3">
        <div>
          <div class="text-title-small">Delete workspace</div>
          <div class="text-body-medium text-medium-emphasis">
            Deleting a workspace permanently removes its data.
            <template v-if="workspace.role === 'owner' && ownedWorkspaceCount <= 1">
              Your last self-owned workspace cannot be deleted.
            </template>
          </div>
        </div>
        <v-btn
          color="error"
          variant="tonal"
          prepend-icon="mdi-delete-outline"
          :disabled="workspace.role !== 'owner' || ownedWorkspaceCount <= 1 || deleting"
          @click="deleteDialog = true"
        >
          Delete workspace
        </v-btn>
      </div>
    </v-card-text>
  </v-card>

  <v-dialog v-model="deleteDialog" max-width="480" :persistent="deleting">
    <v-card title="Delete workspace?" rounded="xl">
      <v-card-text>
        This permanently deletes {{ workspace.name }} and all data stored in it. This action cannot
        be undone.
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" :disabled="deleting" @click="deleteDialog = false">Cancel</v-btn>
        <v-btn color="error" variant="flat" :loading="deleting" @click="removeWorkspace">
          Delete workspace
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
