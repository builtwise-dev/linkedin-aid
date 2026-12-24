<script setup lang="ts">
import { computed } from 'vue';
import CrmTagsInput, { type CrmTagOption } from '@/components/crm/CrmTagsInput.vue';
import type { CrmWorkspaceMember } from '@/composables/crm/useCrmWorkspaces';
import type { FieldFormValues } from '@/types/crm/object-settings';

const props = defineProps<{
  form: FieldFormValues;
  error?: string;
  tags: CrmTagOption[];
  tagGroupName?: string | null;
  members: CrmWorkspaceMember[];
  autofocus?: boolean;
}>();

const emit = defineEmits<{
  update: [values: Partial<FieldFormValues>];
  blur: [];
}>();

const INPUT_TYPES: Record<string, string> = {
  email: 'email',
  url: 'url',
  phone: 'tel',
  date: 'date',
  date_time: 'datetime-local',
};

const PLACEHOLDERS: Record<string, string> = {
  email: 'name@example.com',
  url: 'https://example.com',
  phone: '+1 555 123 4567',
};

const checkboxItems = [
  { title: 'No default', value: '' },
  { title: 'Checked', value: 'true' },
  { title: 'Unchecked', value: 'false' },
];

const isNumeric = computed(() => ['number', 'currency'].includes(props.form.type));

const optionItems = computed(() =>
  props.form.options
    .filter((option) => option.label.trim())
    .map((option) => ({ title: option.label.trim(), value: option.id })),
);

/** Leaves out options that were removed or emptied after they were picked. */
const selectedOptionIds = computed(() =>
  props.form.defaultOptionIds.filter((id) => optionItems.value.some((item) => item.value === id)),
);

const memberItems = computed(() =>
  props.members.map((member) => ({
    title: member.displayName || member.email,
    value: member.userId,
  })),
);

function updateValue(value: string | null | undefined) {
  emit('update', { defaultValue: value ?? '' });
}
</script>

<template>
  <CrmTagsInput
    v-if="form.type === 'tags'"
    :model-value="form.defaultTags"
    :tags="tags"
    :tag-group-id="form.tagGroupId || null"
    :group-name="tagGroupName"
    label="Default tags"
    :autofocus="autofocus"
    @update:model-value="emit('update', { defaultTags: $event })"
  />

  <v-select
    v-else-if="form.type === 'single_select'"
    :model-value="selectedOptionIds[0] ?? null"
    :items="optionItems"
    label="Default option (optional)"
    no-data-text="Add options first"
    variant="outlined"
    density="comfortable"
    hide-details="auto"
    clearable
    :autofocus="autofocus"
    @update:model-value="emit('update', { defaultOptionIds: $event ? [$event] : [] })"
  />

  <v-select
    v-else-if="form.type === 'multi_select'"
    :model-value="selectedOptionIds"
    :items="optionItems"
    label="Default options (optional)"
    no-data-text="Add options first"
    variant="outlined"
    density="comfortable"
    hide-details="auto"
    multiple
    chips
    closable-chips
    :autofocus="autofocus"
    @update:model-value="emit('update', { defaultOptionIds: $event })"
  />

  <v-select
    v-else-if="form.type === 'checkbox'"
    :model-value="form.defaultValue"
    :items="checkboxItems"
    label="Default state"
    variant="outlined"
    density="comfortable"
    hide-details="auto"
    :autofocus="autofocus"
    @update:model-value="updateValue"
  />

  <v-autocomplete
    v-else-if="form.type === 'workspace_member'"
    :model-value="form.defaultValue || null"
    :items="memberItems"
    label="Default member (optional)"
    variant="outlined"
    density="comfortable"
    hide-details="auto"
    clearable
    :autofocus="autofocus"
    @update:model-value="updateValue"
  />

  <v-textarea
    v-else-if="form.type === 'multiline_text'"
    :model-value="form.defaultValue"
    :error-messages="error"
    label="Default value (optional)"
    rows="3"
    auto-grow
    variant="outlined"
    density="comfortable"
    hide-details="auto"
    :autofocus="autofocus"
    @update:model-value="updateValue"
    @blur="emit('blur')"
  />

  <v-text-field
    v-else
    :model-value="form.defaultValue"
    :error-messages="error"
    :type="INPUT_TYPES[form.type] ?? 'text'"
    :inputmode="isNumeric ? 'decimal' : undefined"
    :placeholder="PLACEHOLDERS[form.type]"
    :suffix="form.type === 'currency' ? form.currencyCode : undefined"
    label="Default value (optional)"
    variant="outlined"
    density="comfortable"
    hide-details="auto"
    clearable
    :autofocus="autofocus"
    @update:model-value="updateValue"
    @blur="emit('blur')"
  />
</template>
