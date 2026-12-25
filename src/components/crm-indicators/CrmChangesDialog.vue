<script setup lang="ts">
import { computed } from 'vue';
import AppModal from '@/components/ui/AppModal.vue';
import { getRelativeTime } from '@/helpers/date-helper';
import type { CrmChange } from '@/helpers/crm-changes-helper';

interface Props {
  changes: readonly CrmChange[];
  /** When the LinkedIn data was captured. */
  capturedAt: number;
  /** When the CRM record was last changed, by anyone. */
  recordUpdatedAt?: string;
  /** What an update does besides the listed changes. */
  note?: string;
  saving: boolean;
}

const props = defineProps<Props>();

const show = defineModel<boolean>('show', { required: true });

defineEmits<{ update: [] }>();

const groups = computed(() => {
  const applied = props.changes.filter((change) => !change.kept);

  return [
    { key: 'important', title: 'Important', changes: applied.filter((item) => item.important) },
    { key: 'other', title: 'Other changes', changes: applied.filter((item) => !item.important) },
    {
      key: 'kept',
      title: 'Edited by hand',
      hint: 'Your values stay. In the CRM you can reset a field to use the LinkedIn value.',
      changes: props.changes.filter((change) => change.kept),
    },
  ].filter((group) => group.changes.length);
});

const removedCount = computed(
  () => props.changes.filter((change) => !change.kept && !change.to).length,
);

/** An old capture could replace newer values; manual edits are safe either way. */
const isRecordNewer = computed(
  () =>
    !!props.recordUpdatedAt &&
    new Date(props.recordUpdatedAt).getTime() > props.capturedAt &&
    props.changes.some((change) => !change.kept),
);
</script>

<template>
  <AppModal v-model:show="show" title="LinkedIn vs CRM" compact>
    <p class="captured">LinkedIn data captured {{ getRelativeTime(capturedAt) }}.</p>

    <p v-if="isRecordNewer" class="notice">
      The CRM record was changed after that, so some of its values may be newer. Reload the LinkedIn
      page to compare with the latest data.
    </p>

    <p v-if="removedCount" class="notice">
      Updating removes {{ removedCount }}
      {{ removedCount === 1 ? 'saved value' : 'saved values' }} that LinkedIn no longer shows.
    </p>

    <section v-for="group in groups" :key="group.key" class="group">
      <h4>{{ group.title }} ({{ group.changes.length }})</h4>
      <p v-if="group.hint" class="hint">{{ group.hint }}</p>

      <dl>
        <div v-for="change in group.changes" :key="change.key" class="change">
          <dt>{{ change.label }}</dt>

          <dd v-if="change.from">
            <span class="side">CRM</span>
            <span class="value" :class="{ replaced: !change.kept }">{{ change.from }}</span>
          </dd>

          <dd>
            <span class="side">LinkedIn</span>
            <span v-if="change.to" class="value latest">{{ change.to }}</span>
            <span v-else class="value removed">Not listed</span>
          </dd>
        </div>
      </dl>
    </section>

    <p v-if="note" class="hint">{{ note }}</p>

    <template #footer>
      <button type="button" class="button" :disabled="saving" @click="show = false">Not now</button>
      <button
        type="button"
        class="button primary"
        :disabled="saving"
        :aria-busy="saving"
        @click="$emit('update')"
      >
        {{ saving ? 'Updating…' : 'Update CRM' }}
      </button>
    </template>
  </AppModal>
</template>

<style scoped>
p {
  margin: 0;
}

.captured,
.hint {
  color: #64748b;
  font-size: 0.75rem;
}

.notice {
  margin-top: 8px;
  padding: 8px 10px;
  border: 1px solid #f0d58c;
  border-radius: 6px;
  background: #fff8e6;
  color: #875900;
  font-size: 0.8rem;
}

.group {
  margin: 14px 0;
}

h4 {
  margin: 0;
  color: #1e293b;
  font-size: 0.85rem;
}

dl {
  margin: 6px 0 0;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}

.change {
  padding: 8px 10px;
}

.change + .change {
  border-top: 1px solid #e2e8f0;
}

dt {
  color: #334155;
  font-size: 0.8rem;
  font-weight: 600;
}

dd {
  display: flex;
  gap: 8px;
  margin: 2px 0 0;
  font-size: 0.8rem;
}

.side {
  flex: 0 0 52px;
  color: #64748b;
}

.value {
  min-width: 0;
  max-height: 120px;
  overflow-y: auto;
  overflow-wrap: anywhere;
  white-space: pre-line;
}

.replaced {
  color: #64748b;
  text-decoration: line-through;
}

.latest {
  color: #17663a;
}

.removed {
  color: #b42318;
}

.button {
  min-height: 36px;
  padding: 7px 12px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  background: #fff;
  color: #334155;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.button:hover:not(:disabled) {
  background: #f8fafc;
}

.button.primary {
  border-color: #0a66c2;
  background: #0a66c2;
  color: #fff;
}

.button.primary:hover:not(:disabled) {
  border-color: #004182;
  background: #004182;
}

.button:focus-visible {
  outline: 2px solid #0a66c2;
  outline-offset: 2px;
}

.button:disabled {
  opacity: 0.65;
  cursor: default;
}
</style>
