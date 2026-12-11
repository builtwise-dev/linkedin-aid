<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation } from '@vue/apollo-composable';
import { apolloClient } from '@/graphql/client';
import definitionsSource from '@/graphql/operations/crm-object-definitions.graphql?raw';
import createObjectSource from '@/graphql/operations/create-crm-object.graphql?raw';
import createFieldSource from '@/graphql/operations/create-crm-field.graphql?raw';
import deleteObjectSource from '@/graphql/operations/delete-crm-object.graphql?raw';
import deleteFieldSource from '@/graphql/operations/delete-crm-field.graphql?raw';
import { useCrmWorkspaces } from '@/composables/crm/useCrmWorkspaces';
import { useCrmTagGroups } from '@/composables/crm/useCrmTags';
import { crmCurrencyOptions } from '@/constants/crm-currencies';

interface FieldDefinition {
  id: string;
  key: string;
  label: string;
  type: string;
  kind: string;
  unique: boolean;
  required: boolean;
  options?: string | null;
  relationCardinality?: string | null;
  relatedObjectKey?: string | null;
  defaultCurrencyCode?: string | null;
  defaultValue?: string | null;
  dataSource: string;
  multiple: boolean;
  hasPrimary: boolean;
  tagGroupId?: string | null;
}

interface ObjectDefinition {
  id: string;
  key: string;
  label: string;
  pluralLabel: string;
  kind: string;
  description?: string | null;
  fields: FieldDefinition[];
}

const { workspaces, loading: workspacesLoading } = useCrmWorkspaces();
const { records: tagGroups } = useCrmTagGroups();
const workspaceId = ref('');
const definitions = ref<ObjectDefinition[]>([]);
const loading = ref(false);
const errorMessage = ref('');
const dialog = ref<'object' | 'field' | null>(null);
const selectedObjectId = ref('');
const expandedObjects = ref<string[]>([]);
const objectName = ref('');
const objectPlural = ref('');
const fieldName = ref('');
const fieldType = ref('text');
const fieldUnique = ref(false);
const fieldRequired = ref(false);
const fieldOptions = ref('');
const relationCardinality = ref('many_to_one');
const relatedObjectKey = ref('');
const defaultCurrencyCode = ref('USD');
const fieldDefaultValue = ref('');
const dataSource = ref('manual');
const multiple = ref(false);
const hasPrimary = ref(false);
const tagGroupId = ref('');
const fieldTypes = [
  { title: 'Text', value: 'text' },
  { title: 'Email', value: 'email' },
  { title: 'Phone', value: 'phone' },
  { title: 'Phone numbers', value: 'phone_numbers' },
  { title: 'Email addresses', value: 'email_addresses' },
  { title: 'URL', value: 'url' },
  { title: 'Image', value: 'image' },
  { title: 'Number', value: 'number' },
  { title: 'Currency', value: 'currency' },
  { title: 'Multiline text', value: 'multiline_text' },
  { title: 'Date', value: 'date' },
  { title: 'Date and time', value: 'date_time' },
  { title: 'Single select', value: 'single_select' },
  { title: 'Multi select', value: 'multi_select' },
  { title: 'Location', value: 'location' },
  { title: 'Checkbox', value: 'checkbox' },
  { title: 'Relationship', value: 'relationship' },
  { title: 'Workspace member', value: 'workspace_member' },
  { title: 'Tags', value: 'tags' },
];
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
const canManage = computed(() => {
  const workspace = workspaces.value.find((item) => item.id === workspaceId.value);
  return workspace?.role === 'owner' || workspace?.role === 'admin';
});
const relationCardinalities = [
  { title: 'One to one', value: 'one_to_one' },
  { title: 'One to many', value: 'one_to_many' },
  { title: 'Many to one', value: 'many_to_one' },
  { title: 'Many to many', value: 'many_to_many' },
];
const relatedObjects = computed(() =>
  definitions.value.map((item) => ({ title: item.pluralLabel, value: item.key })),
);
const definitionsQuery = gql(definitionsSource) as DocumentNode;
const createObject = useMutation(gql(createObjectSource) as DocumentNode);
const createField = useMutation(gql(createFieldSource) as DocumentNode);
const deleteObject = useMutation(gql(deleteObjectSource) as DocumentNode);
const deleteField = useMutation(gql(deleteFieldSource) as DocumentNode);

watch(
  workspaces,
  (items) => {
    if (!items.some((item) => item.id === workspaceId.value))
      workspaceId.value = items[0]?.id ?? '';
  },
  { immediate: true },
);

async function loadDefinitions() {
  if (!workspaceId.value) {
    definitions.value = [];
    return;
  }
  loading.value = true;
  errorMessage.value = '';
  try {
    const result = await apolloClient.query<{ crmObjectDefinitions: ObjectDefinition[] }>({
      query: definitionsQuery,
      variables: { workspaceId: workspaceId.value },
      fetchPolicy: 'network-only',
    });
    definitions.value = result.data?.crmObjectDefinitions ?? [];
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Could not load object settings.';
  } finally {
    loading.value = false;
  }
}

watch(workspaceId, () => void loadDefinitions(), { immediate: true });

function openObjectDialog() {
  objectName.value = '';
  objectPlural.value = '';
  dialog.value = 'object';
}

function describeFieldOptions(options?: string | null) {
  if (!options) return '';
  try {
    const values = JSON.parse(options) as unknown;
    if (!Array.isArray(values)) return options;
    return values
      .map((option) =>
        typeof option === 'string' ? option : (option?.label ?? option?.value ?? ''),
      )
      .filter(Boolean)
      .join(', ');
  } catch {
    return options;
  }
}

function openFieldDialog(objectId: string) {
  selectedObjectId.value = objectId;
  fieldName.value = '';
  fieldType.value = 'text';
  fieldUnique.value = false;
  fieldRequired.value = false;
  fieldOptions.value = '';
  relationCardinality.value = 'many_to_one';
  relatedObjectKey.value = definitions.value.find((item) => item.id !== objectId)?.key ?? '';
  defaultCurrencyCode.value = 'USD';
  fieldDefaultValue.value = '';
  dataSource.value = 'manual';
  multiple.value = ['email_addresses', 'phone_numbers'].includes(fieldType.value);
  hasPrimary.value = multiple.value;
  tagGroupId.value = '';
  dialog.value = 'field';
}

watch(fieldType, (type) => {
  if (type === 'email_addresses' || type === 'phone_numbers') {
    multiple.value = true;
    hasPrimary.value = true;
  } else if (type !== 'workspace_member') {
    multiple.value = false;
    hasPrimary.value = false;
  }
});

async function saveObject() {
  try {
    await createObject.mutate({
      variables: {
        workspaceId: workspaceId.value,
        input: { key: objectName.value, label: objectName.value, pluralLabel: objectPlural.value },
      },
    });
    dialog.value = null;
    await loadDefinitions();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Could not create object.';
  }
}

async function saveField() {
  if (fieldType.value === 'relationship' && !relatedObjectKey.value) return;
  try {
    await createField.mutate({
      variables: {
        workspaceId: workspaceId.value,
        input: {
          objectId: selectedObjectId.value,
          key: fieldName.value,
          label: fieldName.value,
          type: fieldType.value,
          unique: fieldUnique.value,
          required: fieldRequired.value,
          options: fieldOptions.value || null,
          relationCardinality:
            fieldType.value === 'relationship' ? relationCardinality.value : null,
          relatedObjectKey: fieldType.value === 'relationship' ? relatedObjectKey.value : null,
          defaultCurrencyCode: fieldType.value === 'currency' ? defaultCurrencyCode.value : null,
          defaultValue: fieldDefaultValue.value.trim() || null,
          dataSource: dataSource.value,
          multiple: multiple.value,
          hasPrimary: hasPrimary.value,
          tagGroupId: fieldType.value === 'tags' ? tagGroupId.value || null : null,
        },
      },
    });
    dialog.value = null;
    await loadDefinitions();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Could not create field.';
  }
}

async function removeObject(objectId: string) {
  try {
    await deleteObject.mutate({ variables: { workspaceId: workspaceId.value, objectId } });
    await loadDefinitions();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Could not delete object.';
  }
}

async function removeField(fieldId: string) {
  try {
    await deleteField.mutate({ variables: { workspaceId: workspaceId.value, fieldId } });
    await loadDefinitions();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Could not delete field.';
  }
}
</script>

<template>
  <v-container max-width="1000" class="py-8">
    <div class="d-flex align-center justify-space-between flex-wrap ga-4 mb-6">
      <div>
        <h1 class="text-h5 font-weight-bold">Objects and fields</h1>
        <p class="text-body-2 text-medium-emphasis mt-1">
          Configure the records and fields available in this workspace.
        </p>
      </div>
      <v-select
        v-model="workspaceId"
        :items="workspaces"
        item-title="name"
        item-value="id"
        label="Workspace"
        density="comfortable"
        hide-details
        style="max-width: 260px"
        :loading="workspacesLoading"
      />
    </div>

    <v-alert
      v-if="errorMessage"
      type="error"
      variant="tonal"
      class="mb-4"
      closable
      @click:close="errorMessage = ''"
    >
      {{ errorMessage }}
    </v-alert>
    <v-progress-linear v-if="loading" indeterminate class="mb-4" />

    <div class="d-flex justify-end mb-4">
      <v-btn
        prepend-icon="mdi-plus"
        color="primary"
        :disabled="!canManage"
        @click="openObjectDialog"
      >
        Add custom object
      </v-btn>
    </div>

    <v-expansion-panels v-model="expandedObjects" multiple>
      <v-expansion-panel
        v-for="object in definitions"
        :key="object.id"
        :value="object.id"
        class="mb-3"
      >
        <v-expansion-panel-title>
          <div class="d-flex align-center ga-3">
            <span class="text-subtitle-1 font-weight-medium">{{ object.pluralLabel }}</span>
            <v-chip size="small" variant="tonal">{{ object.kind }}</v-chip>
            <span class="text-caption text-medium-emphasis">{{ object.fields.length }} fields</span>
          </div>
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <p v-if="object.description" class="text-body-2 text-medium-emphasis mb-3">
            {{ object.description }}
          </p>
          <v-table density="comfortable">
            <thead>
              <tr>
                <th>Field</th>
                <th>Type</th>
                <th>Kind</th>
                <th>Value source</th>
                <th>Rules</th>
                <th />
              </tr>
            </thead>
            <tbody>
              <tr v-for="field in object.fields" :key="field.id">
                <td>{{ field.label }}</td>
                <td>{{ field.type.replaceAll('_', ' ') }}</td>
                <td>{{ field.kind }}</td>
                <td>{{ field.dataSource.replaceAll('_', ' ') }}</td>
                <td>
                  <span v-if="field.required">Required</span>
                  <span v-if="field.required && field.unique">·</span>
                  <span v-if="field.unique">Unique</span>
                  <span v-if="field.multiple">Multiple values</span>
                  <span v-if="field.hasPrimary">Primary value</span>
                  <span v-if="field.defaultCurrencyCode">
                    {{ field.defaultCurrencyCode }}
                  </span>
                  <span v-if="field.defaultValue">Default: {{ field.defaultValue }}</span>
                  <span v-if="field.relatedObjectKey">
                    {{ field.relationCardinality?.replaceAll('_', ' ') }} →
                    {{
                      definitions.find((item) => item.key === field.relatedObjectKey)
                        ?.pluralLabel ?? field.relatedObjectKey
                    }}
                  </span>
                  <span v-if="field.options">
                    {{ describeFieldOptions(field.options) }}
                  </span>
                  <span v-if="field.type === 'tags'">
                    {{
                      tagGroups.find((group) => group.id === field.tagGroupId)?.name ?? 'All tags'
                    }}
                  </span>
                  <span
                    v-if="
                      !field.required &&
                      !field.unique &&
                      !field.multiple &&
                      !field.hasPrimary &&
                      !field.defaultCurrencyCode &&
                      !field.defaultValue &&
                      !field.relatedObjectKey &&
                      !field.options &&
                      field.type !== 'tags'
                    "
                    class="text-medium-emphasis"
                  >
                    —
                  </span>
                </td>
                <td class="text-right">
                  <v-btn
                    v-if="field.kind === 'custom'"
                    icon="mdi-delete-outline"
                    variant="text"
                    size="small"
                    aria-label="Delete field"
                    :disabled="!canManage"
                    @click="removeField(field.id)"
                  />
                  <v-tooltip v-else text="System fields are protected">
                    <template #activator="{ props }">
                      <v-icon
                        v-bind="props"
                        icon="mdi-lock-outline"
                        size="small"
                        color="medium-emphasis"
                      />
                    </template>
                  </v-tooltip>
                </td>
              </tr>
            </tbody>
          </v-table>
          <div class="d-flex justify-end ga-2 mt-3">
            <v-btn
              v-if="object.kind === 'custom'"
              variant="text"
              color="error"
              :disabled="!canManage"
              @click="removeObject(object.id)"
            >
              Delete object
            </v-btn>
            <v-btn
              variant="tonal"
              prepend-icon="mdi-plus"
              :disabled="!canManage"
              @click="openFieldDialog(object.id)"
            >
              Add field
            </v-btn>
          </div>
        </v-expansion-panel-text>
      </v-expansion-panel>
    </v-expansion-panels>

    <v-dialog
      :model-value="dialog !== null"
      max-width="480"
      @update:model-value="!$event && (dialog = null)"
    >
      <v-card :title="dialog === 'object' ? 'Create custom object' : 'Add field'">
        <v-card-text>
          <template v-if="dialog === 'object'">
            <v-text-field v-model="objectName" label="Singular name" autofocus />
            <v-text-field v-model="objectPlural" label="Plural name" />
          </template>
          <template v-else>
            <v-text-field v-model="fieldName" label="Field name" autofocus />
            <v-select v-model="fieldType" :items="fieldTypes" label="Field type" />
            <v-select v-model="dataSource" :items="dataSources" label="Value source" />
            <v-select
              v-if="fieldType === 'tags'"
              v-model="tagGroupId"
              :items="[
                { title: 'All tags', value: '' },
                ...tagGroups.map((group) => ({ title: group.name, value: group.id })),
              ]"
              label="Available tags"
              hint="Choose all tags or limit this field to one group."
              persistent-hint
            />
            <v-text-field
              v-if="fieldType !== 'relationship' && fieldType !== 'multi_select'"
              v-model="fieldDefaultValue"
              label="Default value"
              hint="Automatically populated when a record is created."
              persistent-hint
            />
            <v-checkbox
              v-if="fieldType === 'workspace_member'"
              v-model="multiple"
              label="Allow multiple members"
              hide-details
            />
            <v-checkbox
              v-if="fieldType === 'email_addresses' || fieldType === 'phone_numbers'"
              v-model="hasPrimary"
              label="Allow one primary value"
              hide-details
            />
            <template v-if="fieldType === 'relationship'">
              <v-select
                v-model="relatedObjectKey"
                :items="relatedObjects"
                label="Related object"
                :disabled="relatedObjects.length === 0"
              />
              <v-select
                v-model="relationCardinality"
                :items="relationCardinalities"
                label="Relationship cardinality"
              />
            </template>
            <v-select
              v-if="fieldType === 'currency'"
              v-model="defaultCurrencyCode"
              :items="crmCurrencyOptions"
              label="Default currency"
            />
            <v-text-field
              v-if="fieldType === 'single_select' || fieldType === 'multi_select'"
              v-model="fieldOptions"
              label="Options (JSON)"
              placeholder='[{"label":"New","value":"new"}]'
              hint="Enter a JSON array of labels and values."
              persistent-hint
            />
            <v-checkbox v-model="fieldUnique" label="Values must be unique" hide-details />
            <v-checkbox v-model="fieldRequired" label="Require a value" hide-details />
          </template>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="dialog = null">Cancel</v-btn>
          <v-btn
            color="primary"
            :disabled="
              dialog === 'object'
                ? !objectName.trim() || !objectPlural.trim()
                : !fieldName.trim() || (fieldType === 'relationship' && !relatedObjectKey)
            "
            :loading="dialog === 'object' ? createObject.loading.value : createField.loading.value"
            @click="dialog === 'object' ? saveObject() : saveField()"
          >
            Save
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>
