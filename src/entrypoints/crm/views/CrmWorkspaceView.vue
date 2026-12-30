<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import CrmNavigationDrawer from '@/components/crm/CrmNavigationDrawer.vue';
import CrmCommandPalette from '@/components/crm/CrmCommandPalette.vue';
import CrmConnectionRequestUpdates from '@/components/crm/CrmConnectionRequestUpdates.vue';
import CrmNotificationsDrawer from '@/components/crm/CrmNotificationsDrawer.vue';
import CrmAppBar from '@/components/crm/CrmAppBar.vue';
import { useCrmConnectionRequestUpdates } from '@/composables/crm/useCrmConnectionRequestUpdates';
import { useCrmWorkspaces } from '@/composables/crm/useCrmWorkspaces';
import { provideCrmWorkspaceRoute } from '@/composables/crm/useCrmWorkspaceRoute';

provideCrmWorkspaceRoute();

const commandPalette = ref<{ openPalette: () => void } | null>(null);
const notificationsOpen = ref(false);
const route = useRoute();
const router = useRouter();
const { workspaces, workspacesLoading, workspacesError } = useCrmWorkspaces();
const workspaceId = computed(() => route.params.workspaceId);
const workspaceValid = computed(() => {
  return (
    typeof workspaceId.value === 'string' &&
    workspaces.value.some((workspace) => workspace.id === workspaceId.value)
  );
});

const { suggestions, attentionCount, update, dismiss } = useCrmConnectionRequestUpdates(() =>
  workspaceValid.value ? String(workspaceId.value) : undefined,
);

watch(
  [workspacesLoading, workspacesError, workspaceId, workspaceValid],
  ([loading, error, id, valid]) => {
    if (!loading && !error && typeof id === 'string' && !valid) {
      void router.replace({ name: 'crm-entry' });
    }
  },
  { immediate: true },
);
</script>

<template>
  <CrmNavigationDrawer @open-command-palette="commandPalette?.openPalette()" />
  <CrmCommandPalette ref="commandPalette" />
  <CrmNotificationsDrawer
    v-if="workspaceValid"
    v-model="notificationsOpen"
    :has-notifications="suggestions.length > 0"
  >
    <CrmConnectionRequestUpdates :suggestions="suggestions" :update="update" :dismiss="dismiss" />
  </CrmNotificationsDrawer>
  <v-main>
    <CrmAppBar
      :notification-count="attentionCount"
      @toggle-notifications="notificationsOpen = !notificationsOpen"
    />
    <v-container v-if="workspacesLoading" class="py-12 text-center">
      <v-progress-circular indeterminate size="40" color="primary" />
    </v-container>
    <v-container v-else-if="workspacesError" class="py-6">
      <v-alert type="error" variant="tonal">
        Could not verify workspace access. Please retry.
      </v-alert>
    </v-container>
    <router-view v-else-if="workspaceValid" />
  </v-main>
</template>
