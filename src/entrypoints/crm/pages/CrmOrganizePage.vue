<script setup lang="ts">
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import {
  useCrmWorkspaceRoute,
  type CrmWorkspaceSimpleRouteName,
} from '@/composables/crm/useCrmWorkspaceRoute';

type OrganizeTab = { title: string; icon: string; to: CrmWorkspaceSimpleRouteName };

const { toWorkspaceRoute } = useCrmWorkspaceRoute();

const tabs: OrganizeTab[] = [
  { title: 'Segments', icon: 'mdi-filter-variant', to: 'crm-segments' },
  { title: 'Initiatives', icon: 'mdi-bullseye-arrow', to: 'crm-initiatives' },
  { title: 'Tags', icon: 'mdi-tag-multiple-outline', to: 'crm-tags' },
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
      <v-tab
        v-for="tab in tabs"
        :key="tab.to"
        :to="toWorkspaceRoute(tab.to)"
        :prepend-icon="tab.icon"
      >
        {{ tab.title }}
      </v-tab>
    </v-tabs>
    <router-view />
  </v-container>
</template>
