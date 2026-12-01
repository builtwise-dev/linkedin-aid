<script setup lang="ts">
import { ref } from 'vue';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import { useCrmWorkspaces } from '@/composables/useCrmWorkspaces';
import CrmWorkspaceAvatar from '@/components/crm/CrmWorkspaceAvatar.vue';

const { invitations, loading, acceptInvitation, declineInvitation } = useCrmWorkspaces();
const processingInvitationId = ref('');
const processingResponse = ref<'accept' | 'decline' | ''>('');
const invitationError = ref('');

const respondToInvitation = async (invitationId: string, response: 'accept' | 'decline') => {
  processingInvitationId.value = invitationId;
  processingResponse.value = response;
  invitationError.value = '';
  try {
    if (response === 'accept') await acceptInvitation(invitationId);
    else await declineInvitation(invitationId);
  } catch (error) {
    invitationError.value =
      error instanceof Error ? error.message : `Could not ${response} invitation.`;
  } finally {
    processingInvitationId.value = '';
    processingResponse.value = '';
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
    <v-alert v-if="invitationError" type="error" variant="tonal" class="mb-4">
      {{ invitationError }}
    </v-alert>

    <v-card rounded="xl" elevation="0" border>
      <v-list v-if="invitations.length" lines="two">
        <v-list-item v-for="invitation in invitations" :key="invitation.id">
          <template #prepend>
            <CrmWorkspaceAvatar
              :seed="invitation.workspaceId"
              :name="invitation.workspaceName"
              :size="40"
            />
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
              :loading="processingInvitationId === invitation.id && processingResponse === 'accept'"
              :disabled="!!processingInvitationId"
              @click="respondToInvitation(invitation.id, 'accept')"
            >
              Accept
            </v-btn>
            <v-btn
              class="ml-2"
              variant="text"
              :loading="
                processingInvitationId === invitation.id && processingResponse === 'decline'
              "
              :disabled="!!processingInvitationId"
              @click="respondToInvitation(invitation.id, 'decline')"
            >
              Decline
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
