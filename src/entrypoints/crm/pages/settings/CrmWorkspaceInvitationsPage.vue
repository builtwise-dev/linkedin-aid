<script setup lang="ts">
import { ref } from 'vue';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import { useCrmWorkspaces } from '@/composables/crm/useCrmWorkspaces';
import CrmWorkspaceAvatar from '@/components/crm/CrmWorkspaceAvatar.vue';
import { useSnackbar } from '@/composables/useSnackbar';

const { invitations, loading, acceptInvitation, declineInvitation } = useCrmWorkspaces();
const { notifyError, notifySuccess, errorText } = useSnackbar();
const processingInvitationId = ref('');
const processingResponse = ref<'accept' | 'decline' | ''>('');

const respondToInvitation = async (invitationId: string, response: 'accept' | 'decline') => {
  processingInvitationId.value = invitationId;
  processingResponse.value = response;
  try {
    if (response === 'accept') await acceptInvitation(invitationId);
    else await declineInvitation(invitationId);
    notifySuccess(response === 'accept' ? 'Invitation accepted.' : 'Invitation declined.');
  } catch (error) {
    notifyError(errorText(error, `Could not ${response} invitation.`));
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
        <div class="text-title-large mb-2">You’re all caught up</div>
        <p class="text-body-medium text-medium-emphasis">You have no pending workspace invitations.</p>
      </v-card-text>
    </v-card>
  </v-container>
</template>
