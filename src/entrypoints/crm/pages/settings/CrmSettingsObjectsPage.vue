<script setup lang="ts">
import { ref, watch } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation } from '@vue/apollo-composable';
import { apolloClient } from '@/graphql/client';
import definitionsSource from '@/graphql/operations/crm-object-definitions.graphql?raw';
import createObjectSource from '@/graphql/operations/create-crm-object.graphql?raw';
import deleteObjectSource from '@/graphql/operations/delete-crm-object.graphql?raw';
import deleteFieldSource from '@/graphql/operations/delete-crm-field.graphql?raw';
import fieldDeletionImpactSource from '@/graphql/operations/crm-field-deletion-impact.graphql?raw';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useCrmSettingsWorkspace } from '@/composables/crm/useCrmSettingsWorkspace';
import { useCrmTagGroups, useCrmTags } from '@/composables/crm/useCrmTags';
import { useCrmWorkspaceMembers } from '@/composables/crm/useCrmWorkspaceMembers';
import { fieldOptions } from '@/composables/crm/crmViewQuery';
import { getCrmFieldTypeOption } from '@/constants/crm-field-types';
import { canEditField, fieldFormFrom, isSelectType } from '@/helpers/crm-field-form-helper';
import type { FieldDefinition, ObjectDefinition } from '@/types/crm/object-settings';
import CrmFieldDialog from './components/CrmFieldDialog.vue';

const { workspaceId, workspace, canManage } = useCrmSettingsWorkspace();
const { records: tagGroups } = useCrmTagGroups({ workspaceId });
const { records: tags, refetch: refetchTags } = useCrmTags({ workspaceId });
const members = useCrmWorkspaceMembers(workspaceId);
const { confirmAction } = useConfirmDialog();
const definitions = ref<ObjectDefinition[]>([]);
const loading = ref(false);
const errorMessage = ref('');
const objectDialogOpen = ref(false);
const fieldDialogOpen = ref(false);
const selectedObject = ref<ObjectDefinition | null>(null);
const editingField = ref<FieldDefinition | null>(null);
const expandedObjects = ref<string[]>([]);
const objectName = ref('');
const objectPlural = ref('');
const definitionsQuery = gql(definitionsSource) as DocumentNode;
const createObject = useMutation(gql(createObjectSource) as DocumentNode);
const deleteObject = useMutation(gql(deleteObjectSource) as DocumentNode);
const deleteField = useMutation(gql(deleteFieldSource) as DocumentNode);
const fieldDeletionImpactQuery = gql(fieldDeletionImpactSource) as DocumentNode;

function tagGroupName(groupId?: string | null) {
  return tagGroups.value.find((group) => group.id === groupId)?.name ?? null;
}

function describeDefaultTags(field: FieldDefinition) {
  return field.defaultTagIds
    .map((id) => tags.value.find((tag) => tag.id === id)?.name)
    .filter(Boolean)
    .join(', ');
}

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
  objectDialogOpen.value = true;
}

function describeFieldOptions(field: FieldDefinition) {
  return fieldOptions(field)
    .map((option) => option.title)
    .join(', ');
}

/** The default as people read it, not as it is stored. */
function describeDefault(field: FieldDefinition) {
  const value = field.defaultValue ?? '';

  if (isSelectType(field.type)) {
    const { options, defaultOptionIds } = fieldFormFrom(field);
    return defaultOptionIds
      .map((id) => options.find((option) => option.id === id)?.label ?? id)
      .join(', ');
  }
  if (field.type === 'checkbox') return value === 'true' ? 'Checked' : 'Unchecked';
  if (field.type === 'date_time') return new Date(value).toLocaleString();
  if (field.type === 'workspace_member') {
    const member = members.value.find((item) => item.userId === value);
    return member ? member.displayName || member.email : value;
  }

  return value;
}

function openFieldDialog(object: ObjectDefinition, field: FieldDefinition | null = null) {
  selectedObject.value = object;
  editingField.value = field;
  fieldDialogOpen.value = true;
}

function editLabel(field: FieldDefinition) {
  return field.kind === 'system' ? 'Edit default tags' : 'Edit field';
}

async function onFieldSaved() {
  await Promise.all([loadDefinitions(), refetchTags()]);
}

async function saveObject() {
  if (!objectName.value.trim() || !objectPlural.value.trim()) return;
  try {
    await createObject.mutate({
      variables: {
        workspaceId: workspaceId.value,
        input: { key: objectName.value, label: objectName.value, pluralLabel: objectPlural.value },
      },
    });
    objectDialogOpen.value = false;
    await loadDefinitions();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Could not create object.';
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

async function fieldDeletionMessage(field: FieldDefinition) {
  const result = await apolloClient.query<{ crmFieldDeletionImpact: { recordCount: number } }>({
    query: fieldDeletionImpactQuery,
    variables: { workspaceId: workspaceId.value, fieldId: field.id },
    fetchPolicy: 'network-only',
  });
  const count = result.data?.crmFieldDeletionImpact.recordCount ?? 0;
  const records = `${count} ${count === 1 ? 'record' : 'records'}`;

  if (field.type === 'tags') {
    return count
      ? `Its tags will be removed from ${records}. The tags themselves stay in your workspace.`
      : 'No records use it yet. The tags themselves stay in your workspace.';
  }

  return count ? `${records} will lose their value.` : 'No records have a value for it yet.';
}

async function removeField(field: FieldDefinition) {
  try {
    const confirmed = await confirmAction({
      title: `Delete the “${field.label}” field?`,
      message: await fieldDeletionMessage(field),
      confirmText: 'Delete',
    });
    if (!confirmed) return;

    await deleteField.mutate({ variables: { workspaceId: workspaceId.value, fieldId: field.id } });
    await Promise.all([loadDefinitions(), field.type === 'tags' && refetchTags()]);
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Could not delete field.';
  }
}
</script>

<template>
  <CrmPageHeading
    :eyebrow="workspace?.name ?? 'Workspace'"
    title="Objects and fields"
    description="Configure the records and fields available in this workspace."
  >
    <template #actions>
      <v-btn
        prepend-icon="mdi-plus"
        color="primary"
        :disabled="!canManage"
        @click="openObjectDialog"
      >
        Add custom object
      </v-btn>
    </template>
  </CrmPageHeading>

  <v-alert
    v-if="workspace && !canManage"
    type="info"
    variant="tonal"
    icon="mdi-lock-outline"
    class="mb-4"
  >
    You can view this workspace’s objects and fields. Only owners and admins can change them.
  </v-alert>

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

  <v-expansion-panels v-model="expandedObjects" multiple>
    <v-expansion-panel
      v-for="object in definitions"
      :key="object.id"
      :value="object.id"
      class="mb-3"
    >
      <v-expansion-panel-title>
        <div class="d-flex align-center ga-3">
          <span class="text-title-medium font-weight-medium">{{ object.pluralLabel }}</span>
          <v-chip size="small" variant="tonal">{{ object.kind }}</v-chip>
          <span class="text-label-medium text-medium-emphasis">{{ object.fields.length }} fields</span>
        </div>
      </v-expansion-panel-title>
      <v-expansion-panel-text>
        <p v-if="object.description" class="text-body-medium text-medium-emphasis mb-3">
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
              <td>
                <v-chip
                  :prepend-icon="getCrmFieldTypeOption(field.type).icon"
                  size="small"
                  variant="tonal"
                  label
                >
                  {{ getCrmFieldTypeOption(field.type).title }}
                </v-chip>
              </td>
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
                <span v-if="field.defaultValue">Default: {{ describeDefault(field) }}</span>
                <span v-if="field.relatedObjectKey">
                  {{ field.relationCardinality?.replaceAll('_', ' ') }} →
                  {{
                    definitions.find((item) => item.key === field.relatedObjectKey)
                      ?.pluralLabel ?? field.relatedObjectKey
                  }}
                </span>
                <span v-if="field.options">
                  {{ describeFieldOptions(field) }}
                </span>
                <span v-if="field.type === 'tags'">
                  {{ tagGroupName(field.tagGroupId) ?? 'All tags' }}
                </span>

                <span v-if="field.type === 'tags' && field.defaultTagIds.length">
                  · Default: {{ describeDefaultTags(field) }}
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
              <td class="text-right text-no-wrap">
                <v-tooltip v-if="canEditField(field)" :text="editLabel(field)">
                  <template #activator="{ props: tooltipProps }">
                    <v-btn
                      v-bind="tooltipProps"
                      icon="mdi-pencil-outline"
                      variant="text"
                      size="small"
                      :aria-label="`${editLabel(field)}: ${field.label}`"
                      :disabled="!canManage"
                      @click="openFieldDialog(object, field)"
                    />
                  </template>
                </v-tooltip>

                <v-btn
                  v-if="field.kind === 'custom'"
                  icon="mdi-delete-outline"
                  variant="text"
                  size="small"
                  aria-label="Delete field"
                  :disabled="!canManage"
                  @click="removeField(field)"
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
            @click="openFieldDialog(object)"
          >
            Add field
          </v-btn>
        </div>
      </v-expansion-panel-text>
    </v-expansion-panel>
  </v-expansion-panels>

  <CrmFieldDialog
    v-model:open="fieldDialogOpen"
    :workspace-id="workspaceId ?? ''"
    :object="selectedObject"
    :field="editingField"
    :definitions="definitions"
    :tags="tags"
    :tag-groups="tagGroups"
    :members="members"
    @saved="onFieldSaved"
  />

  <v-dialog v-model="objectDialogOpen" max-width="480">
    <v-card title="Create custom object">
      <v-card-text>
        <v-text-field v-model="objectName" label="Singular name" autofocus />
        <v-text-field v-model="objectPlural" label="Plural name" />
      </v-card-text>

      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="objectDialogOpen = false">Cancel</v-btn>

        <v-btn
          color="primary"
          :disabled="!objectName.trim() || !objectPlural.trim()"
          :loading="createObject.loading.value"
          @click="saveObject"
        >
          Save
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
