<script setup lang="ts">
import { computed, ref } from 'vue';
import type { CrmRecordUpdate } from '@/composables/crm/useCrmRecordUpdates';
import type { CrmChange } from '@/helpers/crm-changes-helper';
import { getRelativeTime } from '@/helpers/date-helper';

interface Props {
  record: CrmRecordUpdate;
}
const props = defineProps<Props>();

const isOpen = defineModel<boolean>('open', { required: true });

const emit = defineEmits<{ update: [changeKeys: string[]] }>();

const applicable = computed(() => props.record.allChanges.filter(({ kept }) => !kept));
const hasRemovals = computed(() => applicable.value.some(({ to }) => !to));

/** Changes start selected, apart from those that remove something from the CRM. */
const choices = ref(new Map<string, boolean>());
const isSelected = ({ key, to }: CrmChange) => choices.value.get(key) ?? !!to;
const select = ({ key }: CrmChange, selected: boolean) => choices.value.set(key, selected);

const selected = computed(() => applicable.value.filter(isSelected));
const isAllSelected = computed(() => selected.value.length === applicable.value.length);
const selectAll = (value: boolean) => applicable.value.forEach((change) => select(change, value));

const groups = computed(() =>
  [
    {
      key: 'important',
      title: 'Important',
      changes: applicable.value.filter(({ important }) => important),
    },
    {
      key: 'other',
      title: 'Other changes',
      changes: applicable.value.filter(({ important }) => !important),
    },
    {
      key: 'kept',
      title: 'Edited by hand',
      hint: 'Your values stay. You can reset a field to use the LinkedIn value.',
      changes: props.record.allChanges.filter(({ kept }) => kept),
    },
  ].filter(({ changes }) => changes.length),
);
</script>

<template>
  <v-dialog v-model="isOpen" max-width="640" scrollable>
    <v-card :title="record.name" :subtitle="`LinkedIn, ${getRelativeTime(record.capturedAt)}`">
      <v-divider />

      <v-card-text>
        <v-alert
          v-if="record.isRecordNewer"
          type="warning"
          variant="tonal"
          density="compact"
          class="mb-4"
        >
          The CRM record was changed after this was captured, so some of its values may be newer.
        </v-alert>

        <v-alert v-if="hasRemovals" type="info" variant="tonal" density="compact" class="mb-4">
          LinkedIn no longer lists some saved values. Ticking them removes them from the CRM.
        </v-alert>

        <v-checkbox
          v-if="applicable.length > 1"
          :model-value="isAllSelected"
          :indeterminate="selected.length > 0 && !isAllSelected"
          :label="`Select all (${selected.length} of ${applicable.length})`"
          density="compact"
          color="primary"
          hide-details
          @update:model-value="selectAll(!!$event)"
        />

        <section v-for="group in groups" :key="group.key" class="mt-4">
          <h3 class="text-title-small ma-0">{{ group.title }} ({{ group.changes.length }})</h3>
          <p v-if="group.hint" class="text-body-small text-medium-emphasis ma-0">
            {{ group.hint }}
          </p>

          <div v-for="change in group.changes" :key="change.key" class="pb-3">
            <v-checkbox
              v-if="!change.kept"
              :model-value="isSelected(change)"
              :label="change.label"
              density="compact"
              color="primary"
              hide-details
              @update:model-value="select(change, !!$event)"
            />
            <div v-else class="text-body-medium">{{ change.label }}</div>

            <dl class="comparison text-body-medium" :class="{ indented: !change.kept }">
              <dt class="text-medium-emphasis">CRM</dt>
              <dd :class="{ 'text-medium-emphasis': !change.kept && isSelected(change) }">
                {{ change.from || 'Empty' }}
              </dd>

              <dt class="text-medium-emphasis">LinkedIn</dt>
              <dd v-if="change.to" class="font-weight-medium">{{ change.to }}</dd>
              <dd v-else class="text-error">
                {{ isSelected(change) ? 'Not listed, will be removed from the CRM' : 'Not listed' }}
              </dd>
            </dl>
          </div>
        </section>
      </v-card-text>

      <v-divider />

      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="isOpen = false">Not now</v-btn>
        <v-btn
          color="primary"
          variant="flat"
          :disabled="!selected.length || record.isUpdating"
          @click="
            emit(
              'update',
              selected.map(({ key }) => key),
            )
          "
        >
          Update selected ({{ selected.length }})
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.comparison {
  display: grid;
  grid-template-columns: 72px 1fr;
  gap: 2px 8px;
  margin: 0;
}

.comparison.indented {
  padding-inline-start: 40px;
}

.comparison dd {
  min-width: 0;
  max-height: 120px;
  margin: 0;
  overflow-y: auto;
  overflow-wrap: anywhere;
  white-space: pre-line;
}
</style>
