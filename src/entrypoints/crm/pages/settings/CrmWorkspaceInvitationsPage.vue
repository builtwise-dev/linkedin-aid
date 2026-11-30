<script setup lang="ts">
import { ref } from 'vue';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import { useCrmWorkspaces } from '@/composables/useCrmWorkspaces';

const { invitations, loading, acceptInvitation } = useCrmWorkspaces();
const acceptingInvitationId = ref('');
const acceptError = ref('');

const acceptPending = async (invitationId: string) => {
  acceptingInvitationId.value = invitationId;
  acceptError.value = '';
  try {
    await acceptInvitation(invitationId);
  } catch (error) {
    acceptError.value = error instanceof Error ? error.message : 'Could not accept invitation.';
  } finally {
    acceptingInvitationId.value = '';
  }
};
</script>

<template>
  <v-container>
    <CrmPageHeading
      eyebrow="CRM SETTINGS"
      title="Pending invitations"
      description="Review invitations sent to your account and choose which workspaces to join."
    />

    <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-4" />
    <v-alert v-if="acceptError" type="error" variant="tonal" class="mb-4">
      {{ acceptError }}
    </v-alert>

    <v-card rounded="xl" elevation="0" border>
      <v-list v-if="invitations.length" lines="two">
        <v-list-item v-for="invitation in invitations" :key="invitation.id">
          <template #prepend>
            <v-avatar color="primary" variant="tonal" rounded="lg">
              <v-icon icon="mdi-domain" />
            </v-avatar>
          </template>
          <v-list-item-title>{{ invitation.workspaceName }}</v-list-item-title>
          <v-list-item-subtitle>
            Invited as {{ invitation.role }} by {{ invitation.inviterName }}
            <span v-if="invitation.inviterEmail">({{ invitation.inviterEmail }})</span>
          </v-list-item-subtitle>
          <template #append>
            <v-btn
              color="primary"
              variant="tonal"
              :loading="acceptingInvitationId === invitation.id"
              :disabled="!!acceptingInvitationId"
              @click="acceptPending(invitation.id)"
            >
              Accept
            </v-btn>
          </template>
        </v-list-item>
      </v-list>
      <v-card-text v-else-if="!loading" class="py-10 text-center">
        <v-avatar color="secondary" variant="tonal" size="56" class="mb-4">
          <v-icon icon="mdi-email-check-outline" size="28" />
        </v-avatar>
        <div class="text-h6 mb-2">You’re all caught up</div>
        <p class="text-body-2 text-medium-emphasis">You have no pending workspace invitations.</p>
      </v-card-text>
    </v-card>
  </v-container>
</template>
