<script setup lang="ts">
import { nextTick, reactive, ref, watch } from 'vue';
import { useCrmWorkspaces, type CrmWorkspace } from '@/composables/crm/useCrmWorkspaces';
import {
  CONNECTION_REQUEST_CRM_SETTINGS_KEY,
  DEFAULT_CONNECTION_REQUEST_CRM_SETTINGS,
} from '@/constants/connection-request';
import { CRM_UPDATE_SETTINGS_KEY, DEFAULT_CRM_UPDATE_SETTINGS } from '@/constants/crm-update';
import { CRM_ACTIVE_WORKSPACE_KEY } from '@/constants/workspace';
import { storageService } from '@/services/storage-service';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import CrmWorkspaceAvatar from '@/components/crm/CrmWorkspaceAvatar.vue';
import type { CrmUpdateMode } from '@/types/crm/page-notice';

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

/** Settings that are stored as soon as they change. */
function useStoredSettings<Settings extends object>(key: string, defaults: Settings) {
  const settings = reactive({ ...defaults });
  const isLoaded = ref(false);

  void storageService.getLocal(key).then(async (local) => {
    Object.assign(settings, local[key]);
    await nextTick();
    isLoaded.value = true;
  });

  watch(settings, () => {
    if (isLoaded.value) void storageService.setLocal({ [key]: { ...settings } });
  });

  return { settings, isLoaded };
}

const { settings: updateSettings, isLoaded: updateSettingsLoaded } = useStoredSettings(
  CRM_UPDATE_SETTINGS_KEY,
  DEFAULT_CRM_UPDATE_SETTINGS,
);
const { settings: requestSettings, isLoaded: requestSettingsLoaded } = useStoredSettings(
  CONNECTION_REQUEST_CRM_SETTINGS_KEY,
  DEFAULT_CONNECTION_REQUEST_CRM_SETTINGS,
);

const updateModes: { value: CrmUpdateMode; title: string; description: string }[] = [
  {
    value: 'off',
    title: 'Off',
    description: 'LinkedIn pages are not compared with the CRM while you browse.',
  },
  {
    value: 'ask',
    title: 'Ask me',
    description: 'You are told when something is new, and choose whether to update the CRM.',
  },
];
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
        hint="Used by the popup and by the updates below."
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
      <h2 class="text-title-medium font-weight-medium mb-1">People and companies</h2>

      <p class="text-body-medium text-medium-emphasis mb-3">
        When you open a lead or company in Sales Navigator that is already in the workspace above,
        its CRM record can be compared with what LinkedIn shows now.
      </p>

      <v-radio-group
        v-model="updateSettings.mode"
        label="Update mode"
        color="primary"
        :disabled="!updateSettingsLoaded"
        hide-details
      >
        <v-radio v-for="mode in updateModes" :key="mode.value" :value="mode.value">
          <template #label>
            <span>
              <span class="d-block">{{ mode.title }}</span>
              <span class="d-block text-body-small text-medium-emphasis">
                {{ mode.description }}
              </span>
            </span>
          </template>
        </v-radio>
      </v-radio-group>
    </v-card-text>

    <v-divider />

    <v-card-text>
      <h2 class="text-title-medium font-weight-medium mb-1">Notifications</h2>

      <v-switch
        v-model="updateSettings.showBadge"
        label="Number on the extension icon"
        color="primary"
        :disabled="!updateSettingsLoaded || updateSettings.mode === 'off'"
        messages="How many important values of the open lead or company are new."
      />

      <v-switch
        v-model="updateSettings.notifyAvailable"
        label="Message on LinkedIn when an update is available"
        color="primary"
        class="mt-2"
        :disabled="!updateSettingsLoaded || updateSettings.mode === 'off'"
        messages="Lets you update the CRM or compare the values without leaving the page."
      />

      <v-switch
        v-model="updateSettings.notifyConnection"
        label="Message on LinkedIn when a connection status changes in the CRM"
        color="primary"
        class="mt-2"
        :disabled="!updateSettingsLoaded"
        messages="Needs one of the connection request options below."
      />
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
