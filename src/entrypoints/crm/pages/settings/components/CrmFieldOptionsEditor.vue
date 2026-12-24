<script setup lang="ts">
import { nextTick, ref } from 'vue';
import { createOptionRow } from '@/helpers/crm-field-form-helper';
import type { FieldOptionRow } from '@/types/crm/object-settings';

defineProps<{
  /** Error of the whole list. */
  error?: string;
  /** Errors of single options, by row id. */
  labelErrors: Record<string, string>;
}>();

const options = defineModel<FieldOptionRow[]>({ required: true });

const list = ref<HTMLElement | null>(null);

async function focusOption(index: number) {
  await nextTick();
  list.value?.querySelectorAll('input')[index]?.focus();
}

function updateLabel(id: string, label: string) {
  options.value = options.value.map((option) => (option.id === id ? { ...option, label } : option));
}

function addOption(index = options.value.length) {
  options.value = options.value.toSpliced(index, 0, createOptionRow());
  void focusOption(index);
}

function removeOption(index: number) {
  options.value = options.value.toSpliced(index, 1);
  void focusOption(Math.max(index - 1, 0));
}

/** Pasting several lines, such as a spreadsheet column, adds an option for each. */
function pasteOptions(event: ClipboardEvent, index: number) {
  const labels = (event.clipboardData?.getData('text') ?? '')
    .split(/\r?\n/)
    .map((label) => label.trim())
    .filter(Boolean);
  if (labels.length < 2) return;

  event.preventDefault();

  // An empty row is replaced; a filled one stays above the pasted options.
  const isEmpty = !options.value[index].label.trim();
  const start = isEmpty ? index : index + 1;

  options.value = options.value.toSpliced(
    start,
    isEmpty ? 1 : 0,
    ...labels.map((label) => createOptionRow(label)),
  );
  void focusOption(start + labels.length - 1);
}
</script>

<template>
  <div role="group" aria-label="Options">
    <div class="text-title-small mb-1">Options</div>

    <p class="text-body-small text-medium-emphasis mb-3">
      Press Enter to add another option, or paste a list with one option per line.
    </p>

    <div ref="list" class="d-flex flex-column ga-2">
      <div v-for="(option, index) in options" :key="option.id" class="d-flex align-start ga-1">
        <v-text-field
          :model-value="option.label"
          :aria-label="`Option ${index + 1}`"
          :placeholder="`Option ${index + 1}`"
          :error-messages="labelErrors[option.id]"
          variant="outlined"
          density="compact"
          hide-details="auto"
          @update:model-value="updateLabel(option.id, $event)"
          @keydown.enter.prevent="addOption(index + 1)"
          @paste="pasteOptions($event, index)"
        />

        <v-btn
          icon="mdi-close"
          variant="text"
          size="small"
          :aria-label="`Remove option ${index + 1}`"
          :disabled="options.length === 1"
          @click="removeOption(index)"
        />
      </div>
    </div>

    <div v-if="error" role="alert" class="text-body-small text-error mt-2">{{ error }}</div>

    <v-btn
      variant="text"
      size="small"
      color="primary"
      prepend-icon="mdi-plus"
      class="mt-2"
      @click="addOption()"
    >
      Add option
    </v-btn>
  </div>
</template>
