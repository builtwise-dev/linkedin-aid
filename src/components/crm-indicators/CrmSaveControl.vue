<script setup lang="ts">
import IconTrash from '@/components/icons/IconTrash.vue';

interface Props {
  authenticated: boolean;
  authLoading: boolean;
  checking: boolean;
  saving: boolean;
  saved: boolean;
  removing?: boolean;
  statusError?: string;
  message?: string;
  messageError?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  statusError: '',
  message: '',
  messageError: false,
});

const isLoading = computed(
  () => props.authLoading || props.checking || props.saving || props.removing,
);
const loadingMessage = computed(() => {
  if (props.authLoading) return 'Checking sign-in…';
  if (props.saving) return 'Saving to CRM…';
  if (props.removing) return 'Removing from CRM…';
  return 'Checking CRM…';
});
const saveButtonLabel = computed(() => {
  if (props.authLoading) return 'Checking sign-in…';
  if (!props.authenticated) return 'Sign in to save';
  if (props.saving) return 'Saving to CRM…';
  if (props.removing) return 'Removing from CRM…';
  if (props.checking) return 'Checking CRM…';
  if (props.saved) return 'Saved to CRM';
  return 'Save to CRM';
});

defineEmits<{ save: []; unsave: [] }>();
</script>

<template>
  <section class="crm-save" aria-live="polite">
    <div v-if="isLoading" class="crm-control-loading" role="status">
      <span class="spinner" aria-hidden="true" />
      <span>{{ loadingMessage }}</span>
    </div>

    <template v-else>
      <div class="crm-control-state">
        <span v-if="!authenticated && !authLoading" class="status muted">
          Sign in from Settings to save this record.
        </span>
        <span v-else-if="saved" class="status success">This record is in your CRM.</span>
        <span v-else-if="statusError" class="status warning">
          Couldn’t check CRM status. Saving will update the existing record if it’s already there.
        </span>
        <span
          v-else-if="message"
          class="status"
          :class="{ error: messageError, success: !messageError }"
        >
          {{ message }}
        </span>
      </div>

      <div class="crm-control-actions">
        <button
          type="button"
          class="save-button"
          :class="{ saved: saved }"
          :disabled="!authenticated || authLoading || checking || saving || removing || saved"
          @click="$emit('save')"
        >
          <span v-if="saved" class="check-icon" aria-hidden="true">✓</span>
          <span v-else-if="checking || saving" class="spinner" aria-hidden="true" />
          {{ saveButtonLabel }}
        </button>

        <button
          v-if="saved"
          type="button"
          class="remove-button"
          :disabled="removing"
          :aria-label="removing ? 'Removing from CRM' : 'Remove from CRM'"
          :title="removing ? 'Removing from CRM' : 'Remove from CRM'"
          @click="$emit('unsave')"
        >
          <IconTrash />
        </button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.crm-save {
  padding: 8px;
  font-size: 0.8rem;
  background-color: white;
  border: 1px solid #d1d5db;
  border-radius: 8px;
}

.crm-control-state {
  margin-bottom: 8px;
}

.crm-control-loading {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #475569;
  font-size: 1rem;
}

.crm-control-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.save-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 34px;
  border: 1px solid #0a66c2;
  border-radius: 6px;
  background: #0a66c2;
  color: white;
  padding: 7px 12px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 120ms ease,
    border-color 120ms ease;
}

.save-button:hover:not(:disabled) {
  background: #004182;
  border-color: #004182;
}
.save-button:focus-visible {
  outline: 2px solid #0a66c2;
  outline-offset: 2px;
}
.save-button:disabled {
  opacity: 0.65;
  cursor: default;
}
.save-button.saved {
  background: #e8f5ee;
  border-color: #a8d5b8;
  color: #17663a;
}
.remove-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 1px solid #f0b4b0;
  border-radius: 6px;
  background: #fff;
  color: #b42318;
  padding: 0;
  font: inherit;
  cursor: pointer;
}
.remove-button:focus-visible {
  outline: 2px solid #d92d20;
  outline-offset: 2px;
}
.remove-button:hover:not(:disabled) {
  background: #fef3f2;
  border-color: #d92d20;
}
.remove-button:disabled {
  opacity: 0.65;
  cursor: default;
}
.status {
  line-height: 1.4;
}
.success {
  color: #17663a;
}
.error {
  color: #b42318;
}
.warning {
  color: #875900;
}
.muted {
  color: #64748b;
}
.check-icon {
  font-size: 1rem;
  line-height: 1;
}

.spinner {
  width: 12px;
  height: 12px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: spin 700ms linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .spinner {
    animation: none;
    border-right-color: currentColor;
  }
}
</style>
