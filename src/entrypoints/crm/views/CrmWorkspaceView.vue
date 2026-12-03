<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import CrmNavigationDrawer from '@/components/crm/CrmNavigationDrawer.vue';
import CrmCommandPalette from '@/components/crm/CrmCommandPalette.vue';
import CrmNotificationsDrawer from '@/components/crm/CrmNotificationsDrawer.vue';
import CrmAppBar from '@/components/crm/CrmAppBar.vue';
import { useCrmWorkspaces } from '@/composables/useCrmWorkspaces';
import { provideCrmWorkspaceRoute } from '@/composables/useCrmWorkspaceRoute';

provideCrmWorkspaceRoute();

const commandPalette = ref<{ openPalette: () => void } | null>(null);
const notificationsOpen = ref(false);
const route = useRoute();
const { workspaces } = useCrmWorkspaces();
const workspaceLoaded = computed(() => {
  const workspaceId = route.params.workspaceId;
  return (
    typeof workspaceId === 'string' &&
    workspaces.value.some((workspace) => workspace.id === workspaceId)
  );
});
</script>

<template>
  <CrmNavigationDrawer @open-command-palette="commandPalette?.openPalette()" />
  <CrmCommandPalette ref="commandPalette" />
  <CrmNotificationsDrawer v-if="workspaceLoaded" v-model="notificationsOpen" />
  <v-main>
    <CrmAppBar @toggle-notifications="notificationsOpen = !notificationsOpen" />
    <router-view />
  </v-main>
</template>
