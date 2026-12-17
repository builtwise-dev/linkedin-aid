<script lang="ts" setup>
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
</script>

<template>
  <v-container>
    <CrmPageHeading
      eyebrow="CRM SETTINGS"
      title="General"
      description="Manage CRM preferences and find extension-wide settings."
    />

    <v-row>
      <v-col cols="12" md="8" lg="6">
        <v-card rounded="xl" elevation="0" border height="100%">
          <v-card-item>
            <template #prepend>
              <v-avatar color="secondary" variant="tonal" rounded="lg">
                <v-icon icon="mdi-puzzle-outline" />
              </v-avatar>
            </template>
            <v-card-title>Extension settings</v-card-title>
            <v-card-subtitle>Preferences shared across LinkedIn AID</v-card-subtitle>
          </v-card-item>
          <v-card-text class="text-body-medium text-medium-emphasis">
            Update captured data, copy, titles, profile, and other extension-wide preferences.
          </v-card-text>
          <v-card-actions class="px-4 pb-4">
            <v-btn
              href="settings.html"
              color="primary"
              variant="tonal"
              append-icon="mdi-open-in-new"
            >
              Open extension settings
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
</template>
