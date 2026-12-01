<script setup lang="ts">
import { computed, ref } from 'vue';
import { useAuth } from '@/composables/useAuth';
import type { CrmWorkspaceMember, SentWorkspaceInvitation } from '@/composables/useCrmWorkspaces';
import { emailComparisonKey, workspaceInviteEmailSchema } from '@/schemas/workspace';

const props = defineProps<{
  modelValue: boolean;
  workspaceId: string;
  workspaceName: string;
  members: CrmWorkspaceMember[];
  pendingInvitations: SentWorkspaceInvitation[];
  inviteToWorkspace: (
    workspaceId: string,
    email: string,
    role: 'admin' | 'member',
  ) => Promise<unknown>;
}>();
const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  sent: [];
}>();
const { user } = useAuth();
const open = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
});
const email = ref('');
const role = ref<'admin' | 'member'>('member');
const error = ref('');
const success = ref(false);
const sending = ref(false);
const parsedEmail = computed(() => workspaceInviteEmailSchema.safeParse(email.value));

function getInviteError(value: string) {
  if (!value.trim()) return '';
  const result = workspaceInviteEmailSchema.safeParse(value);
  if (!result.success) return result.error.issues[0]?.message || 'Enter a valid email address.';

  const emailKey = emailComparisonKey(result.data);
  if (user.value?.email && emailComparisonKey(user.value.email) === emailKey) {
    return 'You cannot invite yourself to this workspace.';
  }
  if (
    props.members.some((member) => member.email && emailComparisonKey(member.email) === emailKey)
  ) {
    return 'This person is already a member of this workspace.';
  }
  if (
    props.pendingInvitations.some((invitation) => emailComparisonKey(invitation.email) === emailKey)
  ) {
    return 'An invitation is already pending for this email address.';
  }
  return '';
}

const emailErrorMessage = computed(() => getInviteError(email.value));

const sendInvite = async () => {
  if (sending.value) return;
  const inviteError = getInviteError(email.value);
  if (inviteError) {
    error.value = inviteError;
    return;
  }
  const result = workspaceInviteEmailSchema.safeParse(email.value);
  if (!result.success) {
    error.value = result.error.issues[0]?.message || 'Enter a valid email address.';
    return;
  }

  sending.value = true;
  error.value = '';
  try {
    await props.inviteToWorkspace(props.workspaceId, result.data, role.value);
    email.value = '';
    open.value = false;
    success.value = true;
    emit('sent');
  } catch (sendError) {
    error.value = sendError instanceof Error ? sendError.message : 'Could not send invitation.';
  } finally {
    sending.value = false;
  }
};
</script>

<template>
  <v-dialog v-model="open" max-width="520">
    <v-card rounded="xl">
      <v-card-title class="pt-6 px-6">Invite a member</v-card-title>
      <v-card-subtitle class="px-6">Invite someone to {{ workspaceName }}.</v-card-subtitle>
      <v-card-text class="px-6 pt-5">
        <v-text-field
          v-model="email"
          label="Email address"
          type="email"
          autocomplete="email"
          autofocus
          :error-messages="emailErrorMessage ? [emailErrorMessage] : []"
          @update:model-value="error = ''"
          @keydown.enter="sendInvite"
        />
        <v-select
          v-model="role"
          :items="[
            { title: 'Member', value: 'member' },
            { title: 'Admin', value: 'admin' },
          ]"
          label="Role"
          class="mt-2"
        />
        <v-alert v-if="error" type="error" density="compact" variant="tonal">
          {{ error }}
        </v-alert>
      </v-card-text>
      <v-card-actions class="px-6 pb-5">
        <v-spacer />
        <v-btn variant="text" :disabled="sending" @click="open = false">Cancel</v-btn>
        <v-btn
          color="primary"
          :loading="sending"
          :disabled="!parsedEmail.success || !!emailErrorMessage || sending"
          prepend-icon="mdi-send-outline"
          @click="sendInvite"
        >
          Send invitation
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-snackbar v-model="success" color="success" timeout="5000">Invitation sent.</v-snackbar>
</template>
