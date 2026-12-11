<script setup lang="ts">
import { computed, ref } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@vue/apollo-composable';
import { useCrmTags } from '@/composables/crm/useCrmTags';
import { useSnackbar } from '@/composables/useSnackbar';
import type { CrmTag } from '@/types/crm/data';

const { records: tags, loading, error, refetch } = useCrmTags();
const palette = [
  { name: 'Slate', value: '#64748B' },
  { name: 'Blue', value: '#2563EB' },
  { name: 'Teal', value: '#0F766E' },
  { name: 'Green', value: '#15803D' },
  { name: 'Lime', value: '#65A30D' },
  { name: 'Amber', value: '#D97706' },
  { name: 'Orange', value: '#EA580C' },
  { name: 'Red', value: '#DC2626' },
  { name: 'Rose', value: '#BE123C' },
  { name: 'Pink', value: '#DB2777' },
  { name: 'Purple', value: '#9333EA' },
  { name: 'Indigo', value: '#6D28D9' },
  { name: 'Gray', value: '#475569' },
  { name: 'Cyan', value: '#0891B2' },
  { name: 'Brown', value: '#7C5C37' },
  { name: 'Dark slate', value: '#334155' },
];
interface CrmTagGroup {
  id: string;
  name: string;
}
const groupsQuery = useQuery<{ crmTagGroups: CrmTagGroup[] }>(
  gql(`query CrmTagGroups { crmTagGroups { id name } }`) as DocumentNode,
  { fetchPolicy: 'network-only' },
);
const groups = computed(() => groupsQuery.result.value?.crmTagGroups ?? []);
const groupName = ref('');
const dialog = ref(false);
const editing = ref<CrmTag | null>(null);
const form = ref({ name: '', color: palette[0].value, description: '', group: '' });
const saveTag = useMutation<
  { saveCrmTag: { id: string } },
  { id?: string; name: string; color: string; description?: string; groupId?: string }
>(
  gql(
    `mutation SaveCrmTag($id: String, $name: String!, $color: String!, $description: String, $groupId: String) { saveCrmTag(id: $id, name: $name, color: $color, description: $description, groupId: $groupId) { id } }`,
  ) as DocumentNode,
);
const deleteTag = useMutation<{ deleteCrmTag: boolean }, { id: string }>(
  gql(`mutation DeleteCrmTag($id: String!) { deleteCrmTag(id: $id) }`) as DocumentNode,
);
const saveGroup = useMutation<{ saveCrmTagGroup: CrmTagGroup }, { id?: string; name: string }>(
  gql(
    `mutation SaveCrmTagGroup($id: String, $name: String!) { saveCrmTagGroup(id: $id, name: $name) { id name } }`,
  ) as DocumentNode,
);
const deleteGroup = useMutation<{ deleteCrmTagGroup: boolean }, { id: string }>(
  gql(`mutation DeleteCrmTagGroup($id: String!) { deleteCrmTagGroup(id: $id) }`) as DocumentNode,
);
const { notifySuccess, notifyError } = useSnackbar();
const grouped = computed(() => {
  const groups = new Map<string, CrmTag[]>();
  for (const group of groupsQuery.result.value?.crmTagGroups ?? []) groups.set(group.id, []);
  for (const tag of tags.value) {
    const group = tag.groupId ?? 'ungrouped';
    groups.set(group, [...(groups.get(group) ?? []), tag]);
  }
  return groups;
});

function tagCounts(tag: CrmTag) {
  return [
    {
      key: 'people',
      icon: 'mdi-account-multiple-outline',
      value: tag.peopleCount,
      label: tag.peopleCount === 1 ? '1 person' : `${tag.peopleCount} people`,
    },
    {
      key: 'companies',
      icon: 'mdi-domain',
      value: tag.companiesCount,
      label: tag.companiesCount === 1 ? '1 company' : `${tag.companiesCount} companies`,
    },
    {
      key: 'deals',
      icon: 'mdi-handshake-outline',
      value: tag.dealsCount,
      label: tag.dealsCount === 1 ? '1 deal' : `${tag.dealsCount} deals`,
    },
  ];
}

function open(tag?: CrmTag) {
  editing.value = tag ?? null;
  form.value = {
    name: tag?.name ?? '',
    color: tag?.color ?? palette[0].value,
    description: tag?.description ?? '',
    group: tag?.groupId ?? '',
  };
  dialog.value = true;
}
async function save() {
  try {
    await saveTag.mutate({
      variables: {
        id: editing.value?.id,
        name: form.value.name.trim(),
        color: form.value.color,
        description: form.value.description.trim() || undefined,
        groupId: form.value.group || undefined,
      },
    });
    dialog.value = false;
    await refetch();
    notifySuccess('Tag saved.');
  } catch (cause) {
    notifyError(cause instanceof Error ? cause.message : 'Could not save tag.');
  }
}
async function remove(tag: CrmTag) {
  try {
    await deleteTag.mutate({ variables: { id: tag.id } });
    await refetch();
    notifySuccess('Tag deleted.');
  } catch (cause) {
    notifyError(cause instanceof Error ? cause.message : 'Could not delete tag.');
  }
}
async function addGroup() {
  const name = groupName.value.trim();
  if (!name) return;
  try {
    await saveGroup.mutate({ variables: { name } });
    await groupsQuery.refetch();
    notifySuccess('Tag group created.');
  } catch (cause) {
    notifyError(cause instanceof Error ? cause.message : 'Could not create tag group.');
    return;
  }
  groupName.value = '';
}

async function removeGroup(groupId: string) {
  try {
    await deleteGroup.mutate({ variables: { id: groupId } });
    await Promise.all([groupsQuery.refetch(), refetch()]);
    notifySuccess('Tag group deleted.');
  } catch (cause) {
    notifyError(cause instanceof Error ? cause.message : 'Could not delete tag group.');
  }
}
</script>

<template>
  <v-card title="Tags" rounded="xl" elevation="0" border>
    <template #append>
      <v-btn color="primary" prepend-icon="mdi-plus" @click="open()">New tag</v-btn>
    </template>
    <v-alert v-if="error" type="error" variant="tonal" class="ma-4">
      Could not load tags: {{ error.message }}
      <v-btn size="small" variant="text" @click="refetch()">Retry</v-btn>
    </v-alert>
    <v-skeleton-loader v-else-if="loading" type="list-item, list-item, list-item" />
    <v-card-text v-else>
      <div class="d-flex ga-2 mb-4">
        <v-text-field
          v-model="groupName"
          label="New group"
          density="compact"
          hide-details
          @keydown.enter="addGroup"
        />
        <v-btn variant="tonal" @click="addGroup">Add group</v-btn>
      </div>
      <section v-for="[group, items] in grouped" :key="group" class="mb-5">
        <h3 class="text-subtitle-1 mb-2">
          {{
            group === 'ungrouped'
              ? 'Ungrouped'
              : (groups.find((item) => item.id === group)?.name ?? 'Tag group')
          }}
        </h3>
        <v-btn
          v-if="group !== 'ungrouped'"
          size="small"
          variant="text"
          color="error"
          class="mb-2"
          @click="removeGroup(group)"
        >
          Delete group
        </v-btn>
        <v-list lines="two" border rounded="lg">
          <v-list-item
            v-for="tag in items"
            :key="tag.id"
            :title="tag.name"
            :subtitle="tag.description ?? undefined"
          >
            <template #prepend><v-avatar :color="tag.color" size="14" class="mr-3" /></template>

            <template #append>
              <div class="d-flex align-center ga-1 mr-2">
                <v-tooltip
                  v-for="count in tagCounts(tag)"
                  :key="count.key"
                  :text="count.label"
                  location="top"
                >
                  <template #activator="{ props: tooltipProps }">
                    <v-chip
                      v-bind="tooltipProps"
                      size="small"
                      variant="tonal"
                      :prepend-icon="count.icon"
                      :aria-label="count.label"
                      :class="{ 'text-medium-emphasis': !count.value }"
                    >
                      {{ count.value }}
                    </v-chip>
                  </template>
                </v-tooltip>
              </div>

              <v-btn icon="mdi-pencil-outline" variant="text" size="small" @click="open(tag)" />
              <v-btn icon="mdi-delete-outline" variant="text" size="small" @click="remove(tag)" />
            </template>
          </v-list-item>
        </v-list>
      </section>
      <div v-if="!tags.length" class="text-medium-emphasis">
        No tags yet. Create tags to organize people, companies, and deals by role, urgency, ICP, or
        any criteria you choose.
      </div>
    </v-card-text>
  </v-card>
  <v-dialog v-model="dialog" max-width="520">
    <v-card :title="editing ? 'Edit tag' : 'Create tag'">
      <v-card-text class="d-flex flex-column ga-3">
        <v-text-field v-model="form.name" label="Name" autofocus />
        <v-textarea v-model="form.description" label="Description (optional)" rows="2" />
        <v-select
          v-model="form.group"
          :items="groups"
          item-title="name"
          item-value="id"
          label="Group (optional)"
          clearable
        />
        <div class="text-body-2">Color</div>
        <div class="d-flex flex-wrap ga-3">
          <button
            v-for="color in palette"
            :key="color.value"
            type="button"
            :aria-label="`Select ${color.name}`"
            :title="color.name"
            class="color-option"
            :style="{
              backgroundColor: color.value,
              outline: form.color === color.value ? '3px solid #1d1b20' : 'none',
            }"
            @click="form.color = color.value"
          />
        </div>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="dialog = false">Cancel</v-btn>
        <v-btn color="primary" :disabled="!form.name.trim() || saveTag.loading.value" @click="save">
          Save
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.color-option {
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 50%;
  cursor: pointer;
}
</style>
