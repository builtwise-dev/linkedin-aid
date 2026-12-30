<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { useCrmWorkspaces, type CrmWorkspace } from '@/composables/crm/useCrmWorkspaces';
import {
  CONNECTION_REQUEST_CRM_SETTINGS_KEY,
  DEFAULT_CONNECTION_REQUEST_CRM_SETTINGS,
} from '@/constants/connection-request';
import { CRM_ACTIVE_WORKSPACE_KEY } from '@/constants/workspace';
import { storageService } from '@/services/storage-service';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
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

// Connection requests
const requestSettings = ref({ ...DEFAULT_CONNECTION_REQUEST_CRM_SETTINGS });
const requestSettingsLoaded = ref(false);

void storageService.getLocal(CONNECTION_REQUEST_CRM_SETTINGS_KEY).then(async (local) => {
  Object.assign(requestSettings.value, local[CONNECTION_REQUEST_CRM_SETTINGS_KEY]);
  await nextTick();
  requestSettingsLoaded.value = true;
});

watch(
  requestSettings,
  (settings) => {
    if (!requestSettingsLoaded.value) return;
    void storageService.setLocal({ [CONNECTION_REQUEST_CRM_SETTINGS_KEY]: settings });
  },
  { deep: true },
);
</script>

<template>
  <CrmPageHeading
    eyebrow="TOOLS"
    title="CRM Data Sync"
    description="Choose the workspace this extension works with, and what it keeps up to date there."
  />

  <v-card>
    <v-card-text>
      <v-select
        v-model="selectedWorkspace"
        :items="workspaces"
        item-title="name"
        item-value="id"
        return-object
        label="CRM workspace"
        :loading="loading"
        :disabled="loading || !workspaces.length"
        variant="outlined"
        hint="Used by the popup and by the connection request updates below."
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
      <h2 class="text-title-medium font-weight-medium mb-1">Connection requests</h2>

      <p class="text-body-medium text-medium-emphasis mb-3">
        Keep the connection status of people in your CRM up to date with the requests you send from
        regular LinkedIn profile pages. This only affects people who are already in the workspace
        above: nobody is added, and nothing else about them changes.
      </p>

      <v-switch
        v-model="requestSettings.onSent"
        label="Set “Request sent” when I send a request"
        color="primary"
        :disabled="!requestSettingsLoaded"
        messages="Applies to requests you send after turning this on. Others can be reviewed in the CRM’s notifications."
      />

      <v-switch
        v-model="requestSettings.onAccepted"
        label="Set “Connected” when a request is accepted"
        color="primary"
        class="mt-2"
        :disabled="!requestSettingsLoaded"
        messages="Only for people marked “Request sent”. Noticed once you see them in Sales Navigator as a 1st-degree connection."
      />

      <p class="text-body-small text-medium-emphasis mt-4">
        A status you set by hand in the CRM is kept. If you are signed out or offline, the update
        waits and is sent later.
        <router-link :to="{ name: 'captured-data-connection-requests' }">
          See the state of each update
        </router-link>
      </p>
    </v-card-text>
  </v-card>
</template>
