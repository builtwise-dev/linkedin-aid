<script lang="ts" setup>
import { useAuth } from '@/composables/useAuth';
import DeleteAccountDialog from '@/components/settings/dialogs/DeleteAccountDialog.vue';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';

const { user } = useAuth();
</script>

<template>
  <v-container>
    <CrmPageHeading
      eyebrow="CRM SETTINGS"
      title="Profile"
      description="Manage your CRM profile and account details."
    />

    <v-row>
      <v-col cols="12" md="8" lg="6">
        <v-card rounded="xl" elevation="0" border>
          <v-card-title>Account profile</v-card-title>
          <v-card-text>
            <template v-if="user">
              <div class="d-flex align-center justify-space-between flex-wrap ga-4">
                <div class="d-flex align-center ga-3">
                  <v-avatar size="44" color="primary">
                    <v-img
                      v-if="user.photoURL"
                      :src="user.photoURL"
                      :alt="user.displayName || 'User'"
                    />
                    <v-icon v-else icon="mdi-account" color="white" size="28" />
                  </v-avatar>
                  <div>
                    <div class="text-title-medium font-weight-medium">
                      {{ user.displayName || 'Authorized User' }}
                    </div>
                    <div class="text-body-medium text-medium-emphasis">{{ user.email }}</div>
                  </div>
                </div>
                <DeleteAccountDialog>
                  <template #activator="{ props }">
                    <v-btn
                      v-bind="props"
                      variant="outlined"
                      color="error"
                      prepend-icon="mdi-account-remove"
                    >
                      Delete account
                    </v-btn>
                  </template>
                </DeleteAccountDialog>
              </div>
            </template>
            <div v-else class="text-body-medium text-medium-emphasis">
              Profile details are unavailable.
            </div>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
</template>
