<script setup lang="ts">
import { computed, ref } from 'vue';
import { workspaceInviteEmailSchema } from '@/schemas/workspace';

const props = defineProps<{
  modelValue: boolean;
  workspaceId: string;
  workspaceName: string;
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
const emailRules = [
  (value: string) => {
    const result = workspaceInviteEmailSchema.safeParse(value);
    return result.success || result.error.issues[0]?.message || 'Enter a valid email address.';
  },
];

const sendInvite = async () => {
  if (sending.value) return;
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
          :rules="emailRules"
          validate-on="blur"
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
          :disabled="!parsedEmail.success || sending"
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
