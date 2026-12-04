<script setup lang="ts">
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import CrmPeopleList from '../components/CrmPeopleList.vue';
</script>

<template>
  <v-container>
    <CrmPageHeading
      eyebrow="PEOPLE"
      title="People"
      description="Track lifecycle, LinkedIn connection, and outreach separately for each person."
    />
    <CrmPeopleList />
  </v-container>
</template>
