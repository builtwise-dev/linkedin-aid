<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { toWorkspaceSettingsRoute } from '@/composables/crm/useCrmSettingsWorkspace';
import { useCrmWorkspaces } from '@/composables/crm/useCrmWorkspaces';
import { useSnackbar } from '@/composables/useSnackbar';

const open = defineModel<boolean>({ default: false });

const router = useRouter();
const { createWorkspace } = useCrmWorkspaces();
const { notifyError, notifySuccess, errorText } = useSnackbar();

const name = ref('');
const creating = ref(false);

watch(open, (value) => {
  if (value) name.value = '';
});

/** Creates the workspace and opens its settings. */
const submit = async () => {
  const workspaceName = name.value.trim();
  if (!workspaceName || creating.value) return;

  creating.value = true;
  try {
    const workspace = await createWorkspace(workspaceName);
    if (!workspace) throw new Error('Workspace could not be created.');

    notifySuccess('Workspace created.');
    open.value = false;
    await router.push(toWorkspaceSettingsRoute(workspace.id, 'crm-settings-workspace-overview'));
  } catch (error) {
    notifyError(errorText(error, 'Could not create workspace.'));
  } finally {
    creating.value = false;
  }
};
</script>

<template>
  <v-dialog v-model="open" max-width="480">
    <v-card title="Create workspace" rounded="xl">
      <v-card-text>
        <p class="text-body-medium text-medium-emphasis mb-4">
          Workspaces keep your CRM data and team access organized.
        </p>

        <v-text-field
          v-model="name"
          label="Workspace name"
          autofocus
          maxlength="80"
          @keydown.enter="submit"
        />
      </v-card-text>

      <v-card-actions class="px-6 pb-5">
        <v-spacer />

        <v-btn variant="text" @click="open = false">Cancel</v-btn>

        <v-btn
          color="primary"
          variant="flat"
          :loading="creating"
          :disabled="!name.trim()"
          @click="submit"
        >
          Create workspace
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
