<script setup lang="ts">
import { computed } from 'vue';
import CrmDateInput from '@/components/crm/CrmDateInput.vue';
import CrmTagsInput, { type CrmTagOption } from '@/components/crm/CrmTagsInput.vue';
import type { CrmWorkspaceMember } from '@/composables/crm/useCrmWorkspaces';
import type { FieldFormValues } from '@/types/crm/object-settings';

const props = defineProps<{
  form: FieldFormValues;
  error?: string;
  tags: CrmTagOption[];
  tagGroupName?: string | null;
  members: CrmWorkspaceMember[];
}>();

const emit = defineEmits<{
  update: [values: Partial<FieldFormValues>];
  blur: [];
}>();

const INPUT_TYPES: Record<string, string> = {
  email: 'email',
  url: 'url',
  phone: 'tel',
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

const numberValue = computed<number | null>({
  get: () => (props.form.defaultValue ? Number(props.form.defaultValue) : null),
  set: (value) => updateValue(value === null ? '' : String(value)),
});

// A date and time is kept as `YYYY-MM-DDTHH:mm` and edited in two inputs.

const datePart = computed(() => props.form.defaultValue.slice(0, 10));
const timePart = computed(() => props.form.defaultValue.slice(11, 16));

/** A new date starts at midnight; clearing the date clears the time too. */
function updateDatePart(date: string) {
  updateValue(date && `${date}T${timePart.value || '00:00'}`);
}

/** The clock reports an empty time while its hour or minute is being retyped. */
function updateTimePart(time: string | null) {
  if (time) updateValue(`${datePart.value}T${time}`);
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
    @update:model-value="updateValue"
    @blur="emit('blur')"
  />

  <v-number-input
    v-else-if="form.type === 'number' || form.type === 'currency'"
    v-model="numberValue"
    :error-messages="error"
    :precision="null"
    :control-variant="form.type === 'currency' ? 'hidden' : 'stacked'"
    :suffix="form.type === 'currency' ? form.currencyCode : undefined"
    label="Default value (optional)"
    variant="outlined"
    density="comfortable"
    hide-details="auto"
    clearable
    @blur="emit('blur')"
  />

  <CrmDateInput
    v-else-if="form.type === 'date'"
    :model-value="form.defaultValue"
    :error-messages="error"
    label="Default date (optional)"
    density="comfortable"
    hide-details="auto"
    clearable
    @update:model-value="updateValue"
  />

  <v-row v-else-if="form.type === 'date_time'" density="compact">
    <v-col cols="12" sm="7">
      <CrmDateInput
        :model-value="datePart"
        :error-messages="error"
        label="Default date (optional)"
        density="comfortable"
        hide-details="auto"
        clearable
        @update:model-value="updateDatePart"
      />
    </v-col>

    <v-col cols="12" sm="5">
      <!-- Enter opens the clock, so it must not submit the form as well. -->
      <v-time-input
        :model-value="timePart || null"
        :disabled="!datePart"
        label="Time"
        prepend-icon=""
        prepend-inner-icon="mdi-clock-outline"
        variant="outlined"
        density="comfortable"
        hide-details="auto"
        @update:model-value="updateTimePart"
        @keydown.enter.prevent
      />
    </v-col>
  </v-row>

  <v-text-field
    v-else
    :model-value="form.defaultValue"
    :error-messages="error"
    :type="INPUT_TYPES[form.type] ?? 'text'"
    :placeholder="PLACEHOLDERS[form.type]"
    label="Default value (optional)"
    variant="outlined"
    density="comfortable"
    hide-details="auto"
    clearable
    @update:model-value="updateValue"
    @blur="emit('blur')"
  />
</template>
