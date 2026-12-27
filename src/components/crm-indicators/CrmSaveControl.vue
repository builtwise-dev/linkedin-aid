<script setup lang="ts">
import { computed, inject } from 'vue';
import { Avatar, Style } from '@dicebear/core';
import identicon from '@dicebear/styles/identicon.json' with { type: 'json' };
import IconTrash from '@/components/icons/IconTrash.vue';
import { useCrmWorkspaces } from '@/composables/crm/useCrmWorkspaces';
import { popupWorkspaceIdKey } from '@/entrypoints/popup/context/workspace-context';
import type { CrmChange } from '@/helpers/crm-changes-helper';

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
  messageWarning?: boolean;
  /** What differs between LinkedIn and the saved record. */
  changes?: readonly CrmChange[];
}

const props = withDefaults(defineProps<Props>(), {
  statusError: '',
  message: '',
  messageError: false,
  messageWarning: false,
  changes: () => [],
});

const { workspaces } = useCrmWorkspaces({ enabled: computed(() => props.authenticated) });
const activeWorkspaceId = inject(popupWorkspaceIdKey);
const activeWorkspace = computed(() =>
  workspaces.value.find((workspace) => workspace.id === activeWorkspaceId?.value),
);
const workspaceAvatar = computed(() => {
  if (!activeWorkspace.value) return '';
  return new Avatar(new Style(identicon), { seed: activeWorkspace.value.id }).toDataUri();
});

const isLoading = computed(
  () => props.authLoading || props.checking || props.saving || props.removing,
);

const canSave = computed(
  () => props.authenticated && !props.saved && !isLoading.value && !props.statusError,
);

// Saving again updates the record with what LinkedIn shows now.
const canUpdate = computed(
  () => props.authenticated && props.saved && !isLoading.value && !props.statusError,
);

/** What an update would change; manual edits stay as they are. */
const applicableChanges = computed(() => props.changes.filter((change) => !change.kept));

const hasImportantChange = computed(() =>
  applicableChanges.value.some((change) => change.important),
);

const updateLabel = computed(() => {
  const { length } = applicableChanges.value;
  return `Update: review ${length} ${length === 1 ? 'change' : 'changes'} from LinkedIn`;
});

const saveButtonLabel = computed(() => {
  if (props.authLoading) return 'Checking sign-in…';
  if (!props.authenticated) return 'Sign in to save';
  if (props.saving) return 'Saving…';
  if (props.removing) return 'Removing…';
  if (props.checking) return 'Checking CRM…';
  if (props.saved) return 'Saved';
  return 'Save';
});

defineEmits<{ save: []; unsave: []; review: [] }>();
</script>

<template>
  <section class="crm-save" aria-live="polite">
    <div class="crm-save-header">
      <span class="crm-save-title">CRM</span>
      <span v-if="activeWorkspace" class="crm-save-workspace">
        <img :src="workspaceAvatar" :alt="`${activeWorkspace.name} avatar`" />
        <span>{{ activeWorkspace.name }}</span>
      </span>
    </div>

    <div class="crm-save-content">
      <div v-if="authLoading" class="crm-control-loading" role="status">
        <span class="spinner" aria-hidden="true" />
        <span>Checking sign-in...</span>
      </div>

      <template v-else>
        <div v-if="statusError || message" class="crm-control-state">
          <span v-if="statusError" class="status warning">
            {{ statusError }}
          </span>
          <span
            v-else-if="message"
            class="status"
            :class="{
              error: messageError,
              warning: messageWarning && !messageError,
              success: !messageError && !messageWarning,
            }"
          >
            {{ message }}
          </span>
        </div>

        <div class="crm-control-actions">
          <button
            type="button"
            class="save-button"
            :class="{ saved: saved }"
            :disabled="!canSave"
            @click="$emit('save')"
          >
            <span v-if="saved && !isLoading" class="check-icon" aria-hidden="true">✓</span>
            <span v-else-if="isLoading" class="spinner" aria-hidden="true" />
            <strong>{{ saveButtonLabel }}</strong>
          </button>

          <!-- An update replaces saved values, so what changes is shown before it. -->
          <button
            v-if="saved && applicableChanges.length"
            type="button"
            class="update-button"
            :disabled="!canUpdate"
            :title="updateLabel"
            :aria-label="updateLabel"
            @click="$emit('review')"
          >
            Update
            <span class="update-badge" :class="{ important: hasImportantChange }">
              {{ applicableChanges.length }}
            </span>
          </button>

          <button
            v-if="saved"
            type="button"
            class="remove-button ml-auto"
            :disabled="isLoading"
            :aria-label="removing ? 'Removing from CRM' : 'Remove from CRM'"
            :title="removing ? 'Removing from CRM' : 'Remove from CRM'"
            @click="$emit('unsave')"
          >
            <IconTrash />
          </button>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.crm-save {
  font-size: 0.8rem;
  background-color: white;
  border: 1px solid #d1d5db;
  border-radius: 8px;
}

.crm-save-header {
  padding: 4px 12px;
  border-bottom: 1px solid #d1d5db;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.crm-save-title {
  font-weight: bold;
  line-height: 28px;
}

.crm-save-workspace {
  display: flex;
  align-items: center;
  padding: 2px 4px;
  gap: 6px;
  background-color: #f9f9f9;
  border: 1px solid #dddddd;
  border-radius: 24px;
  font-size: 0.75rem;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.crm-save-workspace img {
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  border-radius: 50%;
}

.crm-save-content {
  padding: 8px;
}

.crm-control-loading {
  min-height: 36px;
  padding: 0 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  color: #475569;
  font-size: 1rem;
}

.crm-control-state {
  margin-bottom: 8px;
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
  min-width: 140px;
  min-height: 36px;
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
.update-button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  background: #fff;
  color: #0a66c2;
  padding: 7px 12px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.update-button:focus-visible {
  outline: 2px solid #0a66c2;
  outline-offset: 2px;
}
.update-button:hover:not(:disabled) {
  background: #f3f8fd;
  border-color: #0a66c2;
}
.update-button:disabled {
  opacity: 0.65;
  cursor: default;
}
.update-badge {
  min-width: 20px;
  padding: 0 6px;
  border-radius: 10px;
  background: #e2e8f0;
  color: #475569;
  font-size: 0.7rem;
  line-height: 20px;
  text-align: center;
}
.update-badge.important {
  background: #fbcfae;
  color: #8a3412;
}
.remove-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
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
