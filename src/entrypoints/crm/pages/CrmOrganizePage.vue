<script setup lang="ts">
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';

const tabs = [
  { title: 'Segments', icon: 'mdi-filter-variant', to: { name: 'crm-segments' } },
  { title: 'Initiatives', icon: 'mdi-bullseye-arrow', to: { name: 'crm-initiatives' } },
  { title: 'Tags', icon: 'mdi-tag-multiple-outline', to: { name: 'crm-tags' } },
];
</script>

<template>
  <v-container>
    <CrmPageHeading
      eyebrow="ORGANIZE"
      title="Organize"
      description="Build focused CRM views, cross-record initiatives, and reusable tags."
    />
    <v-tabs color="primary" class="mb-4">
      <v-tab v-for="tab in tabs" :key="tab.to.name" :to="tab.to" :prepend-icon="tab.icon">
        {{ tab.title }}
      </v-tab>
    </v-tabs>
    <router-view />
  </v-container>
</template>
