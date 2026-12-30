<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  fieldOptions,
  relatedRecordIcon,
  type CrmRelatedRecord,
  type CrmViewField,
} from '@/composables/crm/crmViewQuery';
import CrmDateInput from '@/components/crm/CrmDateInput.vue';
import CrmDateTimeInput from '@/components/crm/CrmDateTimeInput.vue';
import CrmTagsInput from '@/components/crm/CrmTagsInput.vue';
import { tagChoiceConflicts } from '@/helpers/crm-tag-choice-helper';
import { toLocalDateTime } from '@/helpers/date-helper';
import { getExternalHref } from '@/helpers/url-helpers';
import type { CrmTagChoice } from '@/types/crm/data';
import CrmLinkButton from './CrmLinkButton.vue';
import CrmRecordAvatar from './CrmRecordAvatar.vue';
import CrmRelatedRecords from './CrmRelatedRecords.vue';
import CrmResetFieldButton from './CrmResetFieldButton.vue';

const props = defineProps<{
  field: CrmViewField;
  value: unknown;
  formatted: string;
  /** Linked records of the value, shown with their images. */
  related?: CrmRelatedRecord[];
  /** A member edited the value, so LinkedIn saves leave it alone. */
  editedByHand?: boolean;
  /** Says why the value is missing, shown as a badge instead of a dash. */
  emptyLabel?: string;
}>();

const emit = defineEmits<{
  update: [value: unknown];
  /** Go back to the LinkedIn value. */
  reset: [];
}>();

// Longer option lists, such as people, can be searched by typing.
const SEARCHABLE_FROM = 12;

const LIST_TYPES = ['multi_select', 'email_addresses', 'phone_numbers'];

const INPUT_TYPES: Record<string, string> = {
  email: 'email',
  url: 'url',
  phone: 'tel',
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

const emptyBadge = computed(() => (isEmpty.value ? props.emptyLabel : ''));

// A URL field whose value is not a web address stays plain text, so it can still be fixed.
const linkHref = computed(() =>
  props.field.type === 'url' ? getExternalHref(props.value) : null,
);

// Inline controls: selects and checkboxes are edited right in the cell.

// A select whose options are still loading stays a select, so nobody types a raw value.
const isInlineSelect = computed(
  () => props.field.type === 'single_select' && Boolean(props.field.options),
);

// Selects of people or companies show the photo or logo of each option.
const optionIcon = computed(() => relatedRecordIcon(props.field));

const selectedOption = computed(() => options.value.find((option) => option.value === props.value));

function optionImage(value: unknown) {
  return options.value.find((option) => option.value === value)?.image;
}

/** Options with a heading above each group and a divider between groups. */
const selectItems = computed(() =>
  options.value.flatMap((option, index) => {
    const startsGroup = option.group && option.group !== options.value[index - 1]?.group;
    if (!startsGroup) return [option];

    return [
      ...(index ? [{ type: 'divider' }] : []),
      { type: 'subheader', title: option.group },
      option,
    ];
  }),
);

function updateSelect(value: unknown) {
  emit('update', value === undefined || value === '' ? null : value);
}

// Popup editor: every other type is edited in a small menu.

const menuOpen = ref(false);

const draft = ref<unknown>(null);

const isNumeric = computed(() => ['number', 'currency'].includes(props.field.type));

const isList = computed(() => LIST_TYPES.includes(props.field.type));

const listHasOptions = computed(
  () => props.field.type === 'multi_select' && options.value.length > 0,
);

const numberDraft = computed<number | null>({
  get: () => (draft.value === null || draft.value === '' ? null : Number(draft.value)),
  set: (value) => (draft.value = value),
});

/** A date or a date and time, as the date inputs take it. */
const dateDraft = computed<string>({
  get: () => String(draft.value ?? ''),
  set: (value) => (draft.value = value),
});

/** A fixed width, as Vuetify caps the minimum width of a menu at that of its cell. */
const menuWidth = computed(() => {
  if (props.field.type === 'date_time') return 420;
  return isTags.value ? 360 : 280;
});

// Tags fields hold tag names; the editor works with tag ids and new names.

const isTags = computed(() => props.field.type === 'tags');

const tagNames = computed(() =>
  Array.isArray(props.value) ? props.value.map((item) => String(item)) : [],
);

function tagColor(name: string) {
  return props.field.tags?.find((tag) => tag.name === name)?.color;
}

const tagsDraft = ref<CrmTagChoice[]>([]);

const tagsInvalid = computed(
  () => isTags.value && tagChoiceConflicts(tagsDraft.value, props.field.tags ?? []).length > 0,
);

function resetDraft() {
  if (isTags.value) {
    tagsDraft.value = tagNames.value.map((name) => {
      const tag = props.field.tags?.find((item) => item.name === name);
      return tag ? { id: tag.id } : { name };
    });
  } else if (isList.value) draft.value = Array.isArray(props.value) ? [...props.value] : [];
  else if (props.field.type === 'date_time') draft.value = toLocalDateTime(props.value);
  else draft.value = props.value ?? '';
}

watch(menuOpen, (open) => {
  if (open) resetDraft();
});

function draftValue(): unknown {
  if (isTags.value) return tagsDraft.value.length ? tagsDraft.value : null;

  const value = draft.value;

  if (isList.value) {
    const items = (Array.isArray(value) ? value : [])
      .map((item) => String(item).trim())
      .filter(Boolean);

    return items.length ? items : null;
  }

  const text = String(value ?? '').trim();
  if (!text) return null;

  if (isNumeric.value) return Number(text);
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

function reset() {
  emit('reset');
  menuOpen.value = false;
}
</script>

<template>
  <div v-if="!editable" class="cell-fill">
    <CrmLinkButton v-if="linkHref" :href="linkHref" :url="String(value)" />

    <span v-else class="cell-text text-medium-emphasis" :title="formatted">
      <CrmRelatedRecords
        v-if="related?.length && optionIcon"
        :records="related"
        :icon="optionIcon"
      />

      <template v-else>{{ formatted }}</template>
    </span>
  </div>

  <!-- The label lets a click anywhere in the cell toggle the checkbox. -->
  <label v-else-if="field.type === 'checkbox'" class="cell-fill checkbox-cell">
    <v-checkbox-btn
      :model-value="Boolean(value)"
      :aria-label="field.label"
      density="compact"
      color="primary"
      @update:model-value="emit('update', Boolean($event))"
    />

    <CrmResetFieldButton v-if="editedByHand" :field-label="field.label" @reset="reset" />
  </label>

  <component
    :is="options.length > SEARCHABLE_FROM ? 'v-autocomplete' : 'v-select'"
    v-else-if="isInlineSelect"
    :model-value="value ?? null"
    :items="selectItems"
    :aria-label="field.label"
    :clearable="!field.required"
    placeholder="—"
    density="compact"
    variant="plain"
    hide-details
    class="select-cell"
    @update:model-value="updateSelect"
  >
    <template v-if="optionIcon && selectedOption" #prepend-inner>
      <CrmRecordAvatar :image="selectedOption.image" :icon="optionIcon" />
    </template>

    <template v-if="editedByHand" #append-inner>
      <CrmResetFieldButton :field-label="field.label" @reset="reset" />
    </template>

    <template v-if="optionIcon" #item="{ props: itemProps }">
      <v-list-item v-bind="itemProps" role="option" prepend-gap="12">
        <template #prepend>
          <CrmRecordAvatar :image="optionImage(itemProps.value)" :icon="optionIcon" />
        </template>
      </v-list-item>
    </template>
  </component>

  <v-menu
    v-else
    v-model="menuOpen"
    :close-on-content-click="false"
    location="bottom start"
    :width="menuWidth"
  >
    <template #activator="{ props: menuProps }">
      <!-- The link opens the address; the rest of the cell opens the editor. -->
      <div v-if="linkHref" class="link-cell">
        <CrmLinkButton :href="linkHref" :url="String(value)" />

        <v-btn
          v-bind="menuProps"
          :active="menuOpen"
          :aria-label="`Edit ${field.label}`"
          :title="`Edit ${field.label}`"
          variant="text"
          rounded="0"
          :ripple="false"
          class="link-edit-button"
        >
          <v-icon icon="mdi-pencil-outline" size="16" class="link-edit-icon" />
        </v-btn>
      </div>

      <v-btn
        v-else
        v-bind="menuProps"
        :active="menuOpen"
        :class="{ 'text-disabled': isEmpty && !emptyBadge }"
        :title="emptyBadge || formatted"
        :aria-label="`Edit ${field.label}`"
        variant="text"
        rounded="0"
        :ripple="false"
        block
        class="cell-button text-none"
      >
        <span v-if="isTags && tagNames.length" class="cell-chips">
          <v-chip
            v-for="name in tagNames"
            :key="name"
            :color="tagColor(name)"
            size="x-small"
            variant="tonal"
          >
            {{ name }}
          </v-chip>
        </span>

        <v-chip v-else-if="emptyBadge" size="x-small" variant="tonal">{{ emptyBadge }}</v-chip>

        <span v-else class="cell-text">{{ formatted }}</span>
      </v-btn>
    </template>

    <v-card rounded="lg" :title="field.label">
      <v-card-text class="pt-2">
        <CrmTagsInput
          v-if="isTags"
          v-model="tagsDraft"
          :tags="field.tags ?? []"
          :tag-group-id="field.tagGroupId"
          :group-name="field.tagGroupName"
          :label="field.label"
          autofocus
        />

        <v-select
          v-else-if="listHasOptions"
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

        <v-number-input
          v-else-if="isNumeric"
          v-model="numberDraft"
          :label="field.label"
          :precision="null"
          :control-variant="field.type === 'currency' ? 'hidden' : 'stacked'"
          variant="outlined"
          density="comfortable"
          hide-details
          autofocus
          @keydown.enter.prevent="save"
        />

        <CrmDateInput
          v-else-if="field.type === 'date'"
          v-model="dateDraft"
          :label="field.label"
          density="comfortable"
          hide-details
          autofocus
        />

        <CrmDateTimeInput
          v-else-if="field.type === 'date_time'"
          v-model="dateDraft"
          label="Date"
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

        <div v-if="editedByHand" class="mt-3">
          <p class="text-body-small text-medium-emphasis">
            Edited by hand, so LinkedIn saves don’t change it.
          </p>

          <v-btn
            variant="text"
            color="primary"
            size="small"
            prepend-icon="mdi-restore"
            class="text-none ms-n3"
            @click="reset"
          >
            Reset to LinkedIn
          </v-btn>
        </div>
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

        <v-btn
          color="primary"
          variant="flat"
          class="text-none"
          :disabled="tagsInvalid"
          @click="save"
        >
          Save
        </v-btn>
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

/*
 * Every variant fills the whole table cell, which drops its own padding for it (see
 * `field-cell` in CrmObjectViews), so each one brings the cell's 16px inset back.
 */
.cell-chips {
  display: flex;
  gap: 4px;
  max-width: 280px;
  overflow: hidden;
}

.cell-fill {
  display: flex;
  align-items: center;
  height: 100%;
  min-height: var(--v-table-row-height, 36px);
  padding: 0 16px;
}

.checkbox-cell {
  cursor: pointer;
}

/* Reads as cell text: body type, aligned with the text in neighboring cells. */
.cell-button {
  width: 100%;
  height: 100%;
  min-height: var(--v-table-row-height, 36px);
  min-width: 80px;
  justify-content: flex-start;
  padding: 0 16px;
  font-size: inherit;
  font-weight: inherit;
  letter-spacing: normal;
}

.link-cell {
  display: flex;
  align-items: center;
  height: 100%;
  min-height: var(--v-table-row-height, 36px);
  padding-inline-start: 16px;
}

/* Takes the space beside the link, so a click there edits like in the other cells. */
.link-edit-button {
  flex: 1 0 auto;
  height: 100%;
  min-height: var(--v-table-row-height, 36px);
  min-width: 40px;
  justify-content: flex-end;
  margin-inline-start: 4px;
  padding: 0 12px;
}

/* Shown on hover and focus to keep the table calm; always shown on touch screens. */
@media (hover: hover) {
  .link-edit-icon {
    opacity: 0;
  }

  .link-cell:hover .link-edit-icon,
  .link-edit-button:focus-visible .link-edit-icon,
  .link-edit-button.v-btn--active .link-edit-icon {
    opacity: var(--v-medium-emphasis-opacity);
  }
}

/* The inset sits inside the field, so the whole cell opens the select. */
.select-cell {
  height: 100%;
  min-width: 150px;
  font-size: inherit;
}

/* Matches the cell text beside it rather than the field's larger input type. */
.select-cell :deep(.v-field) {
  font-size: inherit;
}

.select-cell :deep(.v-input__control),
.select-cell :deep(.v-field) {
  height: 100%;
}

.select-cell :deep(.v-field) {
  --v-field-padding-start: 16px;
  --v-field-padding-end: 16px;
}

/* An avatar takes the inset instead, with the usual gap to the name. */
.select-cell :deep(.v-field--prepended) {
  --v-field-padding-start: 8px;
  --v-field-padding-after: 0px;

  padding-inline-start: 16px;
}

/* Centers the value and icons in rows taller than the field, like the other cells. */
.select-cell :deep(.v-field__prepend-inner),
.select-cell :deep(.v-field__field),
.select-cell :deep(.v-field__clearable),
.select-cell :deep(.v-field__append-inner) {
  align-items: center;
  padding-top: 0;
  padding-bottom: 0;
}

.select-cell :deep(.v-field__input) {
  padding-top: 0;
  padding-bottom: 0;
}

/* Vuetify pins the input to the top, which raised the dash of an empty select. */
.select-cell :deep(.v-field__input > input) {
  align-self: center;
}
</style>
