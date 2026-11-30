<script setup lang="ts">
import { ref } from 'vue';
import CrmNavigationDrawer from '@/components/crm/CrmNavigationDrawer.vue';
import CrmCommandPalette from '@/components/crm/CrmCommandPalette.vue';
import CrmAppBar from '@/components/crm/CrmAppBar.vue';

const commandPalette = ref<{ openPalette: () => void } | null>(null);
</script>

<template>
  <CrmNavigationDrawer @open-command-palette="commandPalette?.openPalette()" />
  <CrmCommandPalette ref="commandPalette" />
  <v-main>
    <CrmAppBar />
    <router-view />
  </v-main>
</template>
