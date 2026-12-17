<script setup lang="ts">
import { ref, watch } from 'vue';
import { useCrmWorkspaces, type CrmWorkspace } from '@/composables/crm/useCrmWorkspaces';
import { CRM_ACTIVE_WORKSPACE_KEY, CRM_POPUP_ENABLED_KEY } from '@/constants/workspace';
import { storageService } from '@/services/storage-service';
import CrmWorkspaceAvatar from '@/components/crm/CrmWorkspaceAvatar.vue';

const { workspaces, loading } = useCrmWorkspaces();
const enabled = ref(false);
const selectedWorkspace = ref<CrmWorkspace | null>(null);
const settingsLoaded = ref(false);

void storageService.getLocal([CRM_POPUP_ENABLED_KEY, CRM_ACTIVE_WORKSPACE_KEY]).then((local) => {
  enabled.value = local[CRM_POPUP_ENABLED_KEY] === true;
  selectedWorkspace.value =
    workspaces.value.find((workspace) => workspace.id === local[CRM_ACTIVE_WORKSPACE_KEY]) ?? null;
  settingsLoaded.value = true;
});

watch(
  [workspaces, settingsLoaded],
  ([items, isSettingsLoaded]) => {
    if (!isSettingsLoaded || !items.length) return;
    if (items.some((workspace) => workspace.id === selectedWorkspace.value?.id)) return;
    selectedWorkspace.value = items[0];
  },
  { immediate: true },
);

watch(enabled, (value) => {
  void storageService.setLocal({ [CRM_POPUP_ENABLED_KEY]: value });
});

watch(selectedWorkspace, (workspace) => {
  if (workspace) void storageService.setLocal({ [CRM_ACTIVE_WORKSPACE_KEY]: workspace.id });
});
</script>

<template>
  <v-card
    title="CRM Data Sync"
    subtitle="Manage CRM access and the workspace used for CRM data in the extension popup."
  >
    <v-card-text>
      <v-switch v-model="enabled" color="primary" label="Enable CRM in popup" hide-details />
      <v-select
        v-model="selectedWorkspace"
        :items="workspaces"
        item-title="name"
        item-value="id"
        return-object
        label="Popup CRM workspace"
        :loading="loading"
        :disabled="!enabled || loading || !workspaces.length"
        variant="outlined"
        hint="The popup uses this workspace when reading and syncing CRM data."
        persistent-hint
        class="mt-5"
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
  </v-card>
</template>
