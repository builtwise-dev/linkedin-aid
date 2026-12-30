<script setup lang="ts">
import CrmSettingsNavigationDrawer from '@/components/crm/CrmSettingsNavigationDrawer.vue';
</script>

<template>
  <CrmSettingsNavigationDrawer />

  <v-main>
    <!-- Every settings page shares this width, so pages don't set their own container. -->
    <v-container max-width="1100" class="py-8">
      <router-view />
    </v-container>
  </v-main>
</template>
