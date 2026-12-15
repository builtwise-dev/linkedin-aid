<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { fieldOptions, type CrmViewField } from '@/composables/crm/crmViewQuery';

const props = defineProps<{
  field: CrmViewField;
  value: unknown;
  formatted: string;
}>();

const emit = defineEmits<{
  update: [value: unknown];
}>();

const LIST_TYPES = ['multi_select', 'email_addresses', 'phone_numbers'];

const INPUT_TYPES: Record<string, string> = {
  number: 'number',
  currency: 'number',
  email: 'email',
  url: 'url',
  phone: 'tel',
  date: 'date',
  date_time: 'datetime-local',
};

const options = computed(() => fieldOptions(props.field));

const editable = computed(() => !props.field.readonly);

const isEmpty = computed(
  () =>
    props.value === null ||
    props.value === undefined ||
    props.value === '' ||
    (Array.isArray(props.value) && props.value.length === 0),
);

// Inline controls: selects and checkboxes are edited right in the cell.

const isInlineSelect = computed(
  () => props.field.type === 'single_select' && options.value.length > 0,
);

function updateSelect(value: unknown) {
  emit('update', value === undefined || value === '' ? null : value);
}

// Popup editor: every other type is edited in a small menu.

const menuOpen = ref(false);

const draft = ref<unknown>(null);

const isList = computed(() => LIST_TYPES.includes(props.field.type));

const listHasOptions = computed(
  () => props.field.type === 'multi_select' && options.value.length > 0,
);

function toLocalDateTime(value: unknown) {
  const date = new Date(String(value ?? ''));
  if (Number.isNaN(date.getTime())) return '';

  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function resetDraft() {
  if (isList.value) draft.value = Array.isArray(props.value) ? [...props.value] : [];
  else if (props.field.type === 'date_time') draft.value = toLocalDateTime(props.value);
  else draft.value = props.value ?? '';
}

watch(menuOpen, (open) => {
  if (open) resetDraft();
});

function draftValue(): unknown {
  const value = draft.value;

  if (isList.value) {
    const items = (Array.isArray(value) ? value : [])
      .map((item) => String(item).trim())
      .filter(Boolean);

    return items.length ? items : null;
  }

  const text = String(value ?? '').trim();
  if (!text) return null;

  if (INPUT_TYPES[props.field.type] === 'number') return Number(text);
  if (props.field.type === 'date_time') return new Date(text).toISOString();

  return text;
}

function save() {
  emit('update', draftValue());
  menuOpen.value = false;
}

function clear() {
  emit('update', null);
  menuOpen.value = false;
}
</script>

<template>
  <span v-if="!editable" class="cell-text text-medium-emphasis" :title="formatted">
    {{ formatted }}
  </span>

  <v-checkbox-btn
    v-else-if="field.type === 'checkbox'"
    :model-value="Boolean(value)"
    :aria-label="field.label"
    density="compact"
    color="primary"
    @update:model-value="emit('update', Boolean($event))"
  />

  <v-select
    v-else-if="isInlineSelect"
    :model-value="value ?? null"
    :items="options"
    :aria-label="field.label"
    :clearable="!field.required"
    placeholder="—"
    density="compact"
    variant="plain"
    hide-details
    class="select-cell"
    @update:model-value="updateSelect"
  />

  <v-menu
    v-else
    v-model="menuOpen"
    :close-on-content-click="false"
    location="bottom start"
    min-width="280"
  >
    <template #activator="{ props: menuProps }">
      <button
        v-bind="menuProps"
        type="button"
        class="cell-button"
        :class="{ 'text-disabled': isEmpty }"
        :title="formatted"
        :aria-label="`Edit ${field.label}`"
      >
        <span class="cell-text">{{ formatted }}</span>
      </button>
    </template>

    <v-card rounded="lg" :title="field.label">
      <v-card-text class="pt-2">
        <v-select
          v-if="listHasOptions"
          v-model="draft"
          :items="options"
          :label="field.label"
          multiple
          chips
          closable-chips
          variant="outlined"
          density="comfortable"
          hide-details
          autofocus
        />

        <v-combobox
          v-else-if="isList"
          v-model="draft"
          :label="field.label"
          hint="Press Enter after each value"
          persistent-hint
          multiple
          chips
          closable-chips
          variant="outlined"
          density="comfortable"
          autofocus
        />

        <v-textarea
          v-else-if="field.type === 'multiline_text'"
          v-model="draft"
          :label="field.label"
          variant="outlined"
          density="comfortable"
          rows="4"
          auto-grow
          hide-details
          autofocus
        />

        <v-text-field
          v-else
          v-model="draft"
          :label="field.label"
          :type="INPUT_TYPES[field.type] ?? 'text'"
          variant="outlined"
          density="comfortable"
          hide-details
          autofocus
          @keydown.enter.prevent="save"
        />
      </v-card-text>

      <v-card-actions>
        <v-btn
          v-if="!field.required && !isEmpty"
          variant="text"
          color="error"
          class="text-none"
          @click="clear"
        >
          Clear
        </v-btn>

        <v-spacer />

        <v-btn variant="text" class="text-none" @click="menuOpen = false">Cancel</v-btn>

        <v-btn color="primary" variant="flat" class="text-none" @click="save">Save</v-btn>
      </v-card-actions>
    </v-card>
  </v-menu>
</template>

<style scoped>
.cell-text {
  display: inline-block;
  max-width: 280px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
}

.cell-button {
  display: inline-flex;
  min-width: 48px;
  min-height: 28px;
  align-items: center;
  margin: 0 -6px;
  padding: 0 6px;
  border-radius: 4px;
  color: inherit;
  text-align: left;
  cursor: text;
}

.cell-button:hover,
.cell-button:focus-visible {
  background: rgba(var(--v-theme-on-surface), var(--v-hover-opacity));
  outline: none;
}

.select-cell {
  min-width: 150px;
}
</style>
