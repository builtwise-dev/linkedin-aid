<script setup lang="ts">
import { computed, ref } from 'vue';
import AppCheckbox from '@/components/ui/AppCheckbox.vue';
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

defineEmits<{ update: [selectedKeys: string[]] }>();

const applicable = computed(() => props.changes.filter((change) => !change.kept));

const choices = ref(new Map<string, boolean>());

/** Changes start selected, apart from those that remove something from the CRM. */
const isSelected = (change: CrmChange) => choices.value.get(change.key) ?? !!change.to;

const select = (change: CrmChange, selected: boolean) => choices.value.set(change.key, selected);

const selected = computed(() => applicable.value.filter(isSelected));

const isAllSelected = computed(() => selected.value.length === applicable.value.length);

const selectAll = (value: boolean) => applicable.value.forEach((change) => select(change, value));

const groups = computed(() => {
  const important = applicable.value.filter((change) => change.important);
  const other = applicable.value.filter((change) => !change.important);

  return [
    { key: 'important', title: 'Important', changes: important },
    { key: 'other', title: 'Other changes', changes: other },
    {
      key: 'kept',
      title: 'Edited by hand',
      hint: 'Your values stay. In the CRM you can reset a field to use the LinkedIn value.',
      changes: props.changes.filter((change) => change.kept),
    },
  ].filter((group) => group.changes.length);
});

const hasRemovals = computed(() => applicable.value.some((change) => !change.to));

/** An old capture could replace newer values; manual edits are safe either way. */
const isRecordNewer = computed(
  () =>
    !!props.recordUpdatedAt &&
    new Date(props.recordUpdatedAt).getTime() > props.capturedAt &&
    applicable.value.length > 0,
);
</script>

<template>
  <AppModal v-model:show="show" title="LinkedIn vs CRM" compact>
    <p class="captured">LinkedIn data captured {{ getRelativeTime(capturedAt) }}.</p>

    <p v-if="isRecordNewer" class="notice">
      The CRM record was changed after that, so some of its values may be newer. Reload the LinkedIn
      page to compare with the latest data.
    </p>

    <!-- Stays the same while checkboxes change, so the list below does not move. -->
    <p v-if="hasRemovals" class="notice">
      LinkedIn no longer lists some saved values. Ticking them removes them from the CRM.
    </p>

    <div v-if="applicable.length > 1" class="select-all">
      <AppCheckbox
        size="sm"
        :label="`Select all (${selected.length} of ${applicable.length})`"
        :model-value="isAllSelected"
        @update:model-value="selectAll"
      />
    </div>

    <section v-for="group in groups" :key="group.key" class="group">
      <h4>{{ group.title }} ({{ group.changes.length }})</h4>
      <p v-if="group.hint" class="hint">{{ group.hint }}</p>

      <dl>
        <div v-for="change in group.changes" :key="change.key" class="change">
          <dt>
            <AppCheckbox
              v-if="!change.kept"
              size="sm"
              :label="change.label"
              :model-value="isSelected(change)"
              @update:model-value="select(change, $event)"
            />
            <template v-else>{{ change.label }}</template>
          </dt>

          <dd v-if="change.from">
            <span class="side">CRM</span>
            <span class="value" :class="{ replaced: !change.kept && isSelected(change) }">
              {{ change.from }}
            </span>
          </dd>

          <dd>
            <span class="side">LinkedIn</span>
            <span v-if="change.to" class="value latest">{{ change.to }}</span>
            <span v-else class="value removed">
              {{ isSelected(change) ? 'Not listed – will be removed from the CRM' : 'Not listed' }}
            </span>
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
        :disabled="saving || !selected.length"
        :aria-busy="saving"
        @click="
          $emit(
            'update',
            selected.map((change) => change.key),
          )
        "
      >
        {{ saving ? 'Updating…' : `Update selected (${selected.length})` }}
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

/* Flex, as the baseline of an inline checkbox moves when it is ticked. */
.select-all,
dt {
  display: flex;
}

.select-all {
  margin-top: 10px;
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
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}

.button:hover:not(:disabled) {
  background: #f8fafc;
}

.button.primary {
  min-width: 160px;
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
