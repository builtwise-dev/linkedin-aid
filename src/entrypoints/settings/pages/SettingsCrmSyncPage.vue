<script setup lang="ts">
import { ref, watch } from 'vue';
import { useCrmWorkspaces, type CrmWorkspace } from '@/composables/crm/useCrmWorkspaces';
import { CRM_ACTIVE_WORKSPACE_KEY } from '@/constants/workspace';
import { storageService } from '@/services/storage-service';
import CrmWorkspaceAvatar from '@/components/crm/CrmWorkspaceAvatar.vue';

const { workspaces, loading } = useCrmWorkspaces();
const selectedWorkspace = ref<CrmWorkspace | null>(null);
const storedWorkspaceId = ref<string>();
const settingsLoaded = ref(false);

void storageService.getLocal(CRM_ACTIVE_WORKSPACE_KEY).then((local) => {
  storedWorkspaceId.value = local[CRM_ACTIVE_WORKSPACE_KEY];
  settingsLoaded.value = true;
});

watch(
  [workspaces, settingsLoaded],
  ([items, isSettingsLoaded]) => {
    if (!isSettingsLoaded || !items.length) return;
    if (items.some((workspace) => workspace.id === selectedWorkspace.value?.id)) return;
    selectedWorkspace.value =
      items.find((workspace) => workspace.id === storedWorkspaceId.value) ?? items[0];
  },
  { immediate: true },
);

watch(selectedWorkspace, (workspace) => {
  if (workspace) void storageService.setLocal({ [CRM_ACTIVE_WORKSPACE_KEY]: workspace.id });
});
</script>

<template>
  <v-card
    title="CRM Data Sync"
    subtitle="Choose the workspace used for CRM data in the extension popup."
  >
    <v-card-text>
      <v-select
        v-model="selectedWorkspace"
        :items="workspaces"
        item-title="name"
        item-value="id"
        return-object
        label="Popup CRM workspace"
        :loading="loading"
        :disabled="loading || !workspaces.length"
        variant="outlined"
        hint="The popup uses this workspace when reading and syncing CRM data."
        persistent-hint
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
      </v-select>

      <p v-if="!loading && !workspaces.length" class="text-body-medium text-medium-emphasis mt-3">
        Sign in and create or join a workspace to use CRM in the popup.
      </p>
    </v-card-text>

    <v-divider />

    <v-card-text>
      <div class="d-flex align-center mb-2">
        <h2 class="text-title-medium font-weight-medium">Connection requests</h2>
        <v-badge inline content="dev" color="primary" class="ml-2" />
      </div>

      <v-switch
        label="Autosave to CRM on connection request captured"
        color="primary"
        hide-details
      />

      <v-switch
        label="Change status in CRM on connection request accepted"
        color="primary"
        messages="visible"
      >
        <template #message>
          Only changes status from
          <b>Request sent</b>
          to
          <b>Accepted</b>
        </template>
      </v-switch>
    </v-card-text>
  </v-card>
</template>
