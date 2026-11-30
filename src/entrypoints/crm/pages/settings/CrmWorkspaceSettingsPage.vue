<script lang="ts" setup>
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
</script>

<template>
  <v-container>
    <CrmPageHeading
      eyebrow="CRM SETTINGS"
      title="Workspace"
      description="Manage preferences and defaults for your active CRM workspace."
    />

    <v-card rounded="xl" elevation="0" border>
      <v-card-item>
        <template #prepend>
          <v-avatar color="primary" variant="tonal" rounded="lg">
            <v-icon icon="mdi-domain-cog-outline" />
          </v-avatar>
        </template>
        <v-card-title>Workspace preferences</v-card-title>
        <v-card-subtitle>Settings for this CRM workspace</v-card-subtitle>
      </v-card-item>
      <v-card-text class="text-body-2 text-medium-emphasis">
        Workspace preferences will be available here as CRM settings are added.
      </v-card-text>
    </v-card>
  </v-container>
</template>
