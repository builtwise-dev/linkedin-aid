<script setup lang="ts">
import { computed } from 'vue';
import { sameTagName, tagChoiceConflicts } from '@/helpers/crm-tag-choice-helper';
import type { CrmTagChoice } from '@/types/crm/data';

export interface CrmTagOption {
  id: string;
  name: string;
  color: string;
  groupId?: string | null;
}

const props = defineProps<{
  modelValue: CrmTagChoice[];
  /** Every tag in the workspace. */
  tags: CrmTagOption[];
  /** Limits the choice to one group; new tags are created in it. */
  tagGroupId?: string | null;
  groupName?: string | null;
  label: string;
  autofocus?: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: CrmTagChoice[]];
}>();

const allowedTags = computed(() =>
  props.tagGroupId ? props.tags.filter((tag) => tag.groupId === props.tagGroupId) : props.tags,
);

// The combobox holds tag objects for existing tags and plain text for new ones.

type Entry = CrmTagOption | string;

const entries = computed<Entry[]>(() =>
  props.modelValue.map((choice) =>
    'id' in choice
      ? (props.tags.find((tag) => tag.id === choice.id) ?? {
          id: choice.id,
          name: choice.id,
          color: '',
        })
      : choice.name,
  ),
);

function toChoice(entry: Entry): CrmTagChoice | null {
  if (typeof entry !== 'string') return { id: entry.id };

  const name = entry.trim();
  if (!name) return null;

  // Typing the name of a tag that can be picked picks that tag.
  const existing = allowedTags.value.find((tag) => sameTagName(tag.name, name));
  return existing ? { id: existing.id } : { name };
}

function update(value: Entry[] | null) {
  const choices = (value ?? []).map(toChoice).filter((choice) => choice !== null);
  const unique = choices.filter(
    (choice, index) =>
      choices.findIndex((other) =>
        'id' in choice
          ? 'id' in other && other.id === choice.id
          : 'name' in other && sameTagName(other.name, choice.name),
      ) === index,
  );

  emit('update:modelValue', unique);
}

const errorMessages = computed(() =>
  tagChoiceConflicts(props.modelValue, props.tags).map(({ name, groupId }) =>
    groupId
      ? `“${name}” already exists in another group.`
      : `“${name}” already exists without a group.`,
  ),
);

const hint = computed(() =>
  props.tagGroupId
    ? `Only tags from ${props.groupName ? `“${props.groupName}”` : 'this group'}. New tags are added to it.`
    : 'Pick tags, or type a new one and press Enter.',
);

// Typed-in names reach the slots as plain text, whatever the item type says.

function isNew(entry: Entry) {
  return typeof entry === 'string';
}

function entryName(entry: Entry) {
  return typeof entry === 'string' ? entry : entry.name;
}

function entryColor(entry: Entry) {
  return typeof entry === 'string' ? undefined : entry.color || undefined;
}
</script>

<template>
  <v-combobox
    :model-value="entries"
    :items="allowedTags"
    :label="label"
    :hint="hint"
    :error-messages="errorMessages"
    :autofocus="autofocus"
    item-title="name"
    item-value="id"
    return-object
    multiple
    chips
    closable-chips
    persistent-hint
    variant="outlined"
    density="comfortable"
    @update:model-value="update"
  >
    <template #chip="{ props: chipProps, item }">
      <v-chip v-bind="chipProps" size="small" variant="tonal" :color="entryColor(item)">
        <template v-if="isNew(item)" #prepend>
          <v-icon icon="mdi-plus" size="x-small" start />
        </template>

        {{ entryName(item) }}
      </v-chip>
    </template>

    <template #item="{ props: itemProps, item }">
      <v-list-item v-bind="itemProps">
        <template #prepend>
          <v-avatar :color="entryColor(item)" size="12" class="mr-3" />
        </template>
      </v-list-item>
    </template>
  </v-combobox>
</template>
