<script lang="ts" setup>
import { browser } from 'wxt/browser';
import { useAuth } from '@/composables/useAuth';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';

const { user } = useAuth();
const { confirmAction } = useConfirmDialog();
const { notifySuccess } = useSnackbar();

const resetLocalSettings = async () => {
  if (
    await confirmAction({
      title: 'Reset all settings?',
      message: 'Copy, retention, and theme settings will return to their defaults.',
      confirmText: 'Reset',
    })
  ) {
    await browser.storage.local.remove([
      'copyLeadSettings',
      'bulkCopyLeadSettings',
      'capturedEntitiesTTL',
      'theme',
    ]);
    notifySuccess('Settings reset.');
  }
};
</script>

<template>
  <div>
    <v-card title="Profile" subtitle="Manage your CRM profile and account details." class="mb-4">
      <v-card-text>
        <template v-if="user">
          <div class="d-flex align-center justify-space-between flex-wrap ga-4">
            <div class="d-flex align-center ga-3">
              <v-avatar size="44" color="#0073b1">
                <v-img v-if="user.photoURL" :src="user.photoURL" :alt="user.displayName || 'User'" />
                <v-icon v-else icon="mdi-account" color="white" size="28" />
              </v-avatar>
              <div>
                <div class="text-title-medium font-weight-medium">
                  {{ user.displayName || 'Authorized User' }}
                </div>
                <div class="text-body-medium text-medium-emphasis">
                  {{ user.email }}
                </div>
              </div>
            </div>
            <v-btn
              href="crm.html#/settings/profile"
              color="primary"
              variant="tonal"
              append-icon="mdi-open-in-new"
            >
              Manage CRM profile
            </v-btn>
          </div>
        </template>
        <div v-else class="placeholder-content">
          Profile settings will be available here soon.
        </div>
      </v-card-text>
    </v-card>

    <v-card title="Maintenance">
      <v-card-text>
        <v-btn color="error" @click="resetLocalSettings">Reset All Local Preferences</v-btn>
      </v-card-text>
    </v-card>
  </div>
</template>

<style scoped>
.placeholder-content {
  color: #64748b;
  font-size: 0.85rem;
  font-style: italic;
}
</style>
