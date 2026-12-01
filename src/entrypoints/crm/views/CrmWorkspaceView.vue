<script setup lang="ts">
import { ref } from 'vue';
import { useCrmWorkspaces } from '@/composables/useCrmWorkspaces';
import CrmNavigationDrawer from '@/components/crm/CrmNavigationDrawer.vue';
import CrmCommandPalette from '@/components/crm/CrmCommandPalette.vue';
import CrmNotificationsDrawer from '@/components/crm/CrmNotificationsDrawer.vue';
import CrmAppBar from '@/components/crm/CrmAppBar.vue';

const commandPalette = ref<{ openPalette: () => void } | null>(null);
const notificationsOpen = ref(false);

const { activeWorkspaceId } = useCrmWorkspaces();
</script>

<template>
  <CrmNavigationDrawer @open-command-palette="commandPalette?.openPalette()" />
  <CrmCommandPalette ref="commandPalette" />
  <CrmNotificationsDrawer v-if="activeWorkspaceId" v-model="notificationsOpen" />
  <v-main>
    <CrmAppBar @toggle-notifications="notificationsOpen = !notificationsOpen" />
    <router-view />
  </v-main>
</template>
