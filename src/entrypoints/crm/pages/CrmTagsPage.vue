<script setup lang="ts">
import { computed, ref } from 'vue';
import CrmTagDialog from '@/components/crm/CrmTagDialog.vue';
import CrmTagGroupDeleteDialog from '@/components/crm/CrmTagGroupDeleteDialog.vue';
import CrmTagGroupForm from '@/components/crm/CrmTagGroupForm.vue';
import CrmTagGroupSection from '@/components/crm/CrmTagGroupSection.vue';
import {
  fetchCrmTagGroupDeletionImpact,
  useCrmTagGroups,
  useCrmTagMutations,
  useCrmTags,
} from '@/composables/crm/useCrmTags';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import type {
  CrmTag,
  CrmTagFormValues,
  CrmTagGroup,
  CrmTagGroupDeletionImpact,
  CrmTagSection,
} from '@/types/crm/data';

const tagsQuery = useCrmTags();
const groupsQuery = useCrmTagGroups();
const {
  saveTag,
  deleteTag,
  saveTagGroup,
  deleteTagGroup,
  savingTag,
  savingTagGroup,
  deletingTagGroup,
} = useCrmTagMutations();
const { confirmAction } = useConfirmDialog();
const { notifySuccess, notifyError, errorText } = useSnackbar();

const tags = tagsQuery.records;
const groups = groupsQuery.records;
const loading = computed(() => tagsQuery.loading.value || groupsQuery.loading.value);
const error = computed(() => tagsQuery.error.value ?? groupsQuery.error.value);

const sections = computed<CrmTagSection[]>(() => {
  const groupIds = new Set(groups.value.map((group) => group.id));
  const tagsByGroup = Map.groupBy(tags.value, (tag) =>
    tag.groupId && groupIds.has(tag.groupId) ? tag.groupId : null,
  );
  const grouped = groups.value.map((group) => ({
    id: group.id,
    name: group.name,
    group,
    tags: tagsByGroup.get(group.id) ?? [],
  }));
  const ungrouped = tagsByGroup.get(null) ?? [];

  return ungrouped.length
    ? [...grouped, { id: 'ungrouped', name: 'Ungrouped', group: null, tags: ungrouped }]
    : grouped;
});

const tagDialog = ref(false);
const editingTag = ref<CrmTag | null>(null);
const groupName = ref('');

const run = async (action: () => Promise<unknown>, failure: string, success: string) => {
  try {
    await action();
    notifySuccess(success);
    return true;
  } catch (caught) {
    notifyError(errorText(caught, failure));
    return false;
  }
};

function refetchAll() {
  return Promise.all([tagsQuery.refetch(), groupsQuery.refetch()]);
}

function openTag(tag?: CrmTag) {
  editingTag.value = tag ?? null;
  tagDialog.value = true;
}

async function submitTag(values: CrmTagFormValues) {
  const isEdit = !!editingTag.value;

  await run(
    async () => {
      await saveTag({
        variables: {
          id: editingTag.value?.id,
          name: values.name.trim(),
          color: values.color,
          description: values.description.trim() || undefined,
          groupId: values.groupId || undefined,
        },
      });
      tagDialog.value = false;
      await tagsQuery.refetch();
    },
    'Could not save tag.',
    isEdit ? 'Tag updated.' : 'Tag created.',
  );
}

async function removeTag(tag: CrmTag) {
  const confirmed = await confirmAction({
    title: `Delete the “${tag.name}” tag?`,
    message:
      'It will be removed from every person, company, deal, and tags field default it is applied to.',
    confirmText: 'Delete',
  });
  if (!confirmed) return;

  await run(
    async () => {
      await deleteTag({ variables: { id: tag.id } });
      await tagsQuery.refetch();
    },
    'Could not delete tag.',
    'Tag deleted.',
  );
}

async function createGroup(name: string) {
  const created = await run(
    async () => {
      await saveTagGroup({ variables: { name } });
      await groupsQuery.refetch();
    },
    'Could not create tag group.',
    'Tag group created.',
  );
  if (created) groupName.value = '';
}

const groupDeleteDialog = ref(false);
const deletingGroup = ref<CrmTagGroup | null>(null);
const groupImpact = ref<CrmTagGroupDeletionImpact | null>(null);
const loadingGroupImpact = ref(false);

async function removeGroup(section: CrmTagSection) {
  const { group } = section;
  if (!group) return;

  deletingGroup.value = group;
  groupImpact.value = null;
  groupDeleteDialog.value = true;
  loadingGroupImpact.value = true;

  try {
    groupImpact.value = await fetchCrmTagGroupDeletionImpact(group.id);
  } catch (caught) {
    groupDeleteDialog.value = false;
    notifyError(errorText(caught, 'Could not check what the group affects.'));
  } finally {
    loadingGroupImpact.value = false;
  }
}

async function confirmRemoveGroup(deleteTags: boolean) {
  const group = deletingGroup.value;
  if (!group) return;

  await run(
    async () => {
      await deleteTagGroup({ variables: { id: group.id, deleteTags } });
      groupDeleteDialog.value = false;
      await refetchAll();
    },
    'Could not delete tag group.',
    deleteTags ? 'Tag group and its tags deleted.' : 'Tag group deleted.',
  );
}
</script>

<template>
  <v-card title="Tags" rounded="xl" elevation="0" border>
    <template #append>
      <v-btn color="primary" prepend-icon="mdi-plus" @click="openTag()">New tag</v-btn>
    </template>

    <v-alert v-if="error" type="error" variant="tonal" class="ma-4">
      Could not load tags: {{ error.message }}

      <template #append>
        <v-btn size="small" variant="text" @click="refetchAll()">Retry</v-btn>
      </template>
    </v-alert>

    <v-skeleton-loader v-else-if="loading" type="list-item, list-item, list-item" />

    <v-card-text v-else class="d-flex flex-column ga-5">
      <CrmTagGroupForm v-model:name="groupName" :creating="savingTagGroup" @create="createGroup" />

      <CrmTagGroupSection
        v-for="section in sections"
        :key="section.id"
        :section="section"
        @edit-tag="openTag"
        @delete-tag="removeTag"
        @delete-group="removeGroup"
      />

      <p v-if="!tags.length" class="text-body-2 text-medium-emphasis">
        No tags yet. Create tags to organize people, companies, and deals by role, urgency, ICP, or
        any criteria you choose.
      </p>
    </v-card-text>
  </v-card>

  <CrmTagDialog
    v-model:open="tagDialog"
    :tag="editingTag"
    :groups="groups"
    :saving="savingTag"
    @save="submitTag"
  />

  <CrmTagGroupDeleteDialog
    v-model:open="groupDeleteDialog"
    :group="deletingGroup"
    :impact="groupImpact"
    :loading="loadingGroupImpact"
    :deleting="deletingTagGroup"
    @confirm="confirmRemoveGroup"
  />
</template>
