<script setup lang="ts">
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';

const tabs = [
  { title: 'Segments', icon: 'mdi-filter-variant', to: '/organize/segments' },
  { title: 'Initiatives', icon: 'mdi-bullseye-arrow', to: '/organize/initiatives' },
  { title: 'Tags', icon: 'mdi-tag-multiple-outline', to: '/organize/tags' },
];
</script>

<template>
  <v-container>
    <CrmPageHeading eyebrow="ORGANIZE" title="Organize" description="Build focused CRM views, cross-record initiatives, and reusable tags." />
    <v-tabs color="primary" class="mb-4">
      <v-tab v-for="tab in tabs" :key="tab.to" :to="tab.to" :prepend-icon="tab.icon">{{ tab.title }}</v-tab>
    </v-tabs>
    <router-view />
  </v-container>
</template>
