<script lang="ts" setup>
import { browser } from 'wxt/browser';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';

const { confirmAction } = useConfirmDialog();
const { notifySuccess } = useSnackbar();

const version = browser.runtime.getManifest().version;

const resetLocalSettings = async () => {
  const isConfirmed = await confirmAction({
    title: 'Reset all settings?',
    message: 'Copy, retention, and theme settings will return to their defaults.',
    confirmText: 'Reset',
  });
  if (!isConfirmed) return;

  await browser.storage.local.remove([
    'copyLeadSettings',
    'bulkCopyLeadSettings',
    'capturedEntitiesTTL',
    'theme',
  ]);
  notifySuccess('Settings reset.');
};
</script>

<template>
  <CrmPageHeading
    eyebrow="SETTINGS"
    title="General"
    description="Manage the preferences LinkedIn AID keeps in this browser."
  />

  <v-card
    title="Local preferences"
    subtitle="Copy, data retention and theme settings of this browser"
    class="mb-4"
  >
    <v-card-text>
      <v-btn color="error" variant="tonal" @click="resetLocalSettings">
        Reset all local preferences
      </v-btn>
    </v-card-text>
  </v-card>

  <p class="text-body-small text-medium-emphasis">LinkedIn AID v{{ version }}</p>
</template>
