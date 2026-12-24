<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation } from '@vue/apollo-composable';
import { apolloClient } from '@/graphql/client';
import createFieldSource from '@/graphql/operations/create-crm-field.graphql?raw';
import updateFieldSource from '@/graphql/operations/update-crm-field.graphql?raw';
import tagGroupImpactSource from '@/graphql/operations/crm-field-tag-group-impact.graphql?raw';
import type { CrmTagOption } from '@/components/crm/CrmTagsInput.vue';
import { useSnackbar } from '@/composables/useSnackbar';
import type { CrmWorkspaceMember } from '@/composables/crm/useCrmWorkspaces';
import { crmCurrencyOptions } from '@/constants/crm-currencies';
import { crmFieldTypeGroups, getCrmFieldTypeOption } from '@/constants/crm-field-types';
import {
  createOptionRow,
  emptyFieldForm,
  fieldFormFrom,
  hasDefault,
  hasFieldErrors,
  isContactListType,
  isSelectType,
  supportsRequired,
  supportsUnique,
  toCreateFieldInput,
  toUpdateFieldInput,
  validateFieldForm,
} from '@/helpers/crm-field-form-helper';
import { tagChoiceConflicts } from '@/helpers/crm-tag-choice-helper';
import type { CrmTagGroup } from '@/types/crm/data';
import type {
  FieldDefinition,
  FieldFormErrors,
  FieldFormValues,
  ObjectDefinition,
} from '@/types/crm/object-settings';
import CrmFieldDefaultInput from './CrmFieldDefaultInput.vue';
import CrmFieldOptionsEditor from './CrmFieldOptionsEditor.vue';

const props = defineProps<{
  workspaceId: string;
  /** The object that has or gets the field. */
  object: ObjectDefinition | null;
  /** The field to edit; a new one is created when null. */
  field: FieldDefinition | null;
  definitions: ObjectDefinition[];
  tags: CrmTagOption[];
  tagGroups: CrmTagGroup[];
  members: CrmWorkspaceMember[];
}>();

const isOpen = defineModel<boolean>('open', { required: true });

const emit = defineEmits<{ saved: [] }>();

const { errorText } = useSnackbar();

const createField = useMutation(gql(createFieldSource) as DocumentNode);
const updateField = useMutation(gql(updateFieldSource) as DocumentNode);
const tagGroupImpactQuery = gql(tagGroupImpactSource) as DocumentNode;

const saving = computed(() => createField.loading.value || updateField.loading.value);

/** Of predefined fields, only the group and default tags of a tags field can change. */
const isSystemField = computed(() => props.field?.kind === 'system');

const form = reactive<FieldFormValues>(emptyFieldForm());
const saveError = ref('');
const content = ref<{ $el: HTMLElement } | null>(null);

// Mistakes show once an input is left; missing values only after trying to save.

const submitted = ref(false);
const leftInputs = reactive(new Set<'name' | 'defaultValue'>());

watch(isOpen, (open) => {
  if (!open) return;

  Object.assign(form, props.field ? fieldFormFrom(props.field) : emptyFieldForm());
  submitted.value = false;
  leftInputs.clear();
  saveError.value = '';
});

const errors = computed(() =>
  validateFieldForm(
    form,
    // The name of a predefined field can't change, so there is nothing to compare it with.
    isSystemField.value
      ? []
      : (props.object?.fields ?? []).filter((field) => field.id !== props.field?.id),
  ),
);

const visibleErrors = computed<FieldFormErrors>(() => ({
  ...(submitted.value ? errors.value : {}),
  ...(leftInputs.has('name') && { name: errors.value.name }),
  ...(leftInputs.has('defaultValue') && { defaultValue: errors.value.defaultValue }),
  optionLabels: errors.value.optionLabels,
}));

const invalid = computed(
  () =>
    hasFieldErrors(errors.value) ||
    // The tags input explains its conflicts itself.
    (form.type === 'tags' && tagChoiceConflicts(form.defaultTags, props.tags).length > 0),
);

function leaveInput(key: 'name' | 'defaultValue') {
  if (form[key].trim()) leftInputs.add(key);
}

// Field type

const typeItems = crmFieldTypeGroups.flatMap((group) => [
  { type: 'subheader', title: group.title },
  ...group.types,
]);

const typeOption = computed(() => getCrmFieldTypeOption(form.type));

/** The default is typed for the old field type, so it can't be kept. */
function clearDefault() {
  form.defaultValue = '';
  form.defaultOptionIds = [];
  form.defaultTags = [];
  leftInputs.delete('defaultValue');
}

function changeType(type: string) {
  form.type = type;
  clearDefault();
  submitted.value = false;

  if (isSelectType(type) && !form.options.length) form.options = [createOptionRow()];
  if (!supportsUnique(type)) form.unique = false;
  if (!supportsRequired(type)) form.required = false;
}

/** A unique field has no default, so the typed one is dropped. */
function changeUnique(unique: boolean) {
  form.unique = unique;
  if (unique) clearDefault();
}

// Tags

const tagGroupItems = computed(() => [
  { title: 'All tags', value: '' },
  ...props.tagGroups.map((group) => ({ title: group.name, value: group.id })),
]);

const tagGroupName = computed(
  () => props.tagGroups.find((group) => group.id === form.tagGroupId)?.name ?? null,
);

/** Default tags follow the field's group, so existing tags of other groups are dropped. */
function changeTagGroup(groupId: string) {
  form.tagGroupId = groupId;
  form.removeTagsOutsideGroup = false;
  if (!groupId) return;

  form.defaultTags = form.defaultTags.filter(
    (choice) =>
      !('id' in choice) ||
      props.tags.some((tag) => tag.id === choice.id && tag.groupId === groupId),
  );
}

// Records may have tags outside the chosen group, which can stay or go.

const outsideTagRecords = ref(0);
const checkingOutsideTags = ref(false);

watch([isOpen, () => form.tagGroupId], async ([open, tagGroupId], _previous, onCleanup) => {
  outsideTagRecords.value = 0;
  checkingOutsideTags.value = false;

  const { field, workspaceId } = props;
  if (!open || !tagGroupId || field?.type !== 'tags') return;

  let outdated = false;
  onCleanup(() => (outdated = true));

  checkingOutsideTags.value = true;
  try {
    const result = await apolloClient.query<{ crmFieldTagGroupImpact: { recordCount: number } }>({
      query: tagGroupImpactQuery,
      variables: { workspaceId, fieldId: field.id, tagGroupId },
      fetchPolicy: 'network-only',
    });
    if (!outdated) outsideTagRecords.value = result.data?.crmFieldTagGroupImpact.recordCount ?? 0;
  } catch (error) {
    // Saving still works: records keep their tags unless removal is chosen.
    if (!outdated) {
      saveError.value = errorText(error, 'Could not check which records have other tags.');
    }
  } finally {
    if (!outdated) checkingOutsideTags.value = false;
  }
});

const outsideTagsMessage = computed(() => {
  const count = outsideTagRecords.value;
  const records = count === 1 ? '1 record has' : `${count} records have`;
  return `${records} tags outside “${tagGroupName.value ?? 'this group'}”`;
});

// Relationships

const relatedObjects = computed(() =>
  props.definitions.map((item) => ({ title: item.pluralLabel, value: item.key })),
);

const cardinalityItems = computed(() => {
  const source = props.object?.label ?? 'record';
  const related = props.definitions.find((item) => item.key === form.relatedObjectKey);
  const target = related?.label ?? 'related record';

  return [
    {
      title: 'Many to one',
      value: 'many_to_one',
      hint: `Each ${source} links to one ${target}. A ${target} can have many links.`,
    },
    {
      title: 'One to many',
      value: 'one_to_many',
      hint: `Each ${source} can have many links. A ${target} links to one ${source}.`,
    },
    {
      title: 'One to one',
      value: 'one_to_one',
      hint: `Each ${source} links to one ${target}, and the other way around.`,
    },
    {
      title: 'Many to many',
      value: 'many_to_many',
      hint: `Both ${source} and ${target} records can have many links.`,
    },
  ];
});

const cardinalityHint = computed(
  () => cardinalityItems.value.find((item) => item.value === form.relationCardinality)?.hint,
);

const dataSources = [
  { title: 'Manual', value: 'manual' },
  { title: 'LinkedIn', value: 'linkedin' },
  { title: 'Calendar', value: 'calendar' },
  { title: 'Email integration', value: 'email' },
  { title: 'Integration', value: 'integration' },
  { title: 'Derived', value: 'derived' },
  { title: 'AI enrichment', value: 'ai' },
  { title: 'System', value: 'system' },
];

async function focusFirstError() {
  await nextTick();
  const root = content.value?.$el;
  const invalidInput = root?.querySelector<HTMLElement>(
    '.v-input--error input, .v-input--error textarea',
  );

  // The list of options shows its error below the rows instead of on an input.
  const target = invalidInput ?? root?.querySelector<HTMLElement>('[aria-label="Option 1"]');
  target?.focus();
}

async function save() {
  if (saving.value || checkingOutsideTags.value) return;

  submitted.value = true;
  saveError.value = '';
  if (invalid.value) {
    await focusFirstError();
    return;
  }

  try {
    if (props.field) {
      await updateField.mutate({
        variables: {
          workspaceId: props.workspaceId,
          input: toUpdateFieldInput(form, props.field),
        },
      });
    } else if (props.object) {
      await createField.mutate({
        variables: {
          workspaceId: props.workspaceId,
          input: toCreateFieldInput(form, props.object),
        },
      });
    }

    isOpen.value = false;
    emit('saved');
  } catch (error) {
    saveError.value = errorText(error, 'Could not save the field.');
  }
}
</script>

<template>
  <v-dialog v-model="isOpen" max-width="560" scrollable :persistent="saving">
    <v-form novalidate @submit.prevent="save">
      <v-card
        :title="field ? `Edit “${field.label}”` : 'Add field'"
        :subtitle="field ? typeOption.title : object?.pluralLabel"
      >
        <v-card-text ref="content" class="d-flex flex-column ga-4 pt-2">
          <v-alert v-if="saveError" type="error" variant="tonal" density="compact">
            {{ saveError }}
          </v-alert>

          <p v-if="isSystemField" class="text-body-medium text-medium-emphasis">
            This field is predefined, so only its tag settings can change.
          </p>

          <template v-else>
            <v-text-field
              v-model="form.name"
              :error-messages="visibleErrors.name"
              label="Field name"
              variant="outlined"
              density="comfortable"
              hide-details="auto"
              autofocus
              @blur="leaveInput('name')"
            />

            <v-autocomplete
              :model-value="form.type"
              :items="typeItems"
              :prepend-inner-icon="typeOption.icon"
              :hint="
                field ? 'The type can’t change after a field is created.' : typeOption.description
              "
              :disabled="Boolean(field)"
              label="Field type"
              variant="outlined"
              density="comfortable"
              persistent-hint
              @update:model-value="$event && changeType($event)"
            >
              <template #item="{ props: itemProps, item }">
                <v-list-item
                  v-bind="itemProps"
                  :prepend-icon="'icon' in item ? item.icon : undefined"
                  :subtitle="'description' in item ? item.description : undefined"
                />
              </template>
            </v-autocomplete>

            <CrmFieldOptionsEditor
              v-if="isSelectType(form.type)"
              v-model="form.options"
              :error="visibleErrors.options"
              :label-errors="visibleErrors.optionLabels"
            />

            <template v-else-if="!field && form.type === 'relationship'">
              <v-select
                v-model="form.relatedObjectKey"
                :items="relatedObjects"
                :error-messages="visibleErrors.relatedObjectKey"
                label="Related object"
                variant="outlined"
                density="comfortable"
                hide-details="auto"
              />

              <v-select
                v-model="form.relationCardinality"
                :items="cardinalityItems"
                :hint="cardinalityHint"
                label="How records link"
                variant="outlined"
                density="comfortable"
                persistent-hint
              />
            </template>

            <v-autocomplete
              v-else-if="!field && form.type === 'currency'"
              :model-value="form.currencyCode"
              :items="crmCurrencyOptions"
              label="Currency"
              variant="outlined"
              density="comfortable"
              hide-details
              @update:model-value="$event && (form.currencyCode = $event)"
            />
          </template>

          <v-select
            v-if="form.type === 'tags'"
            :model-value="form.tagGroupId"
            :items="tagGroupItems"
            :loading="checkingOutsideTags"
            label="Available tags"
            hint="Choose all tags or limit this field to one group."
            variant="outlined"
            density="comfortable"
            persistent-hint
            @update:model-value="changeTagGroup"
          />

          <v-radio-group
            v-if="outsideTagRecords"
            :model-value="form.removeTagsOutsideGroup ? 'remove' : 'keep'"
            :label="outsideTagsMessage"
            density="compact"
            hide-details
            @update:model-value="form.removeTagsOutsideGroup = $event === 'remove'"
          >
            <v-radio value="keep" label="Keep them on these records" />
            <v-radio value="remove" label="Remove them from these records" />
          </v-radio-group>

          <v-alert
            v-if="outsideTagRecords && form.removeTagsOutsideGroup"
            type="warning"
            variant="tonal"
            density="compact"
          >
            Saving takes these tags off the records, which can’t be undone. The tags themselves stay
            in your workspace.
          </v-alert>

          <CrmFieldDefaultInput
            v-if="hasDefault(form)"
            :key="form.type"
            :form="form"
            :error="visibleErrors.defaultValue"
            :tags="tags"
            :tag-group-name="tagGroupName"
            :members="members"
            @update="Object.assign(form, $event)"
            @blur="leaveInput('defaultValue')"
          />

          <template v-if="!isSystemField">
            <v-select
              v-if="!field"
              v-model="form.dataSource"
              :items="dataSources"
              label="Value source"
              variant="outlined"
              density="comfortable"
              hide-details
            />

            <div>
              <v-checkbox
                v-if="supportsRequired(form.type) || field?.required"
                v-model="form.required"
                label="Require a value"
                density="compact"
                hide-details
              />

              <v-checkbox
                v-if="supportsUnique(form.type) || field?.unique"
                :model-value="form.unique"
                label="Values must be unique"
                density="compact"
                hide-details
                @update:model-value="changeUnique(Boolean($event))"
              />

              <v-checkbox
                v-if="!field && form.type === 'workspace_member'"
                v-model="form.multiple"
                label="Allow multiple members"
                density="compact"
                hide-details
              />

              <v-checkbox
                v-if="!field && isContactListType(form.type)"
                v-model="form.hasPrimary"
                label="Allow one primary value"
                density="compact"
                hide-details
              />
            </div>
          </template>
        </v-card-text>

        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" :disabled="saving" @click="isOpen = false">Cancel</v-btn>

          <v-btn type="submit" color="primary" :loading="saving" :disabled="checkingOutsideTags">
            {{ field ? 'Save' : 'Add field' }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-form>
  </v-dialog>
</template>
