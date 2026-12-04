<script setup lang="ts">
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import CrmCompaniesList from '../components/CrmCompaniesList.vue';
</script>

<template>
  <v-container>
    <CrmPageHeading
      eyebrow="ORGANIZATIONS"
      title="Companies"
      description="Track company lifecycle separately from target, active account, or partner classification."
    />
    <CrmCompaniesList />
  </v-container>
</template>
