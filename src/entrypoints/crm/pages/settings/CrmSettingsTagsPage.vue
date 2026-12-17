<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import CrmSettingsWorkspaceSelect from '@/components/crm/CrmSettingsWorkspaceSelect.vue';
import CrmTagDialog from '@/components/crm/CrmTagDialog.vue';
import CrmTagGroupDeleteDialog from '@/components/crm/CrmTagGroupDeleteDialog.vue';
import CrmTagGroupDialog from '@/components/crm/CrmTagGroupDialog.vue';
import CrmTagGroupSection from '@/components/crm/CrmTagGroupSection.vue';
import { useCrmSettingsWorkspace } from '@/composables/crm/useCrmSettingsWorkspace';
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

const { workspaces, workspacesLoading, workspaceId } = useCrmSettingsWorkspace();

const tagsQuery = useCrmTags({ workspaceId });
const groupsQuery = useCrmTagGroups({ workspaceId });
const {
  saveTag,
  deleteTag,
  saveTagGroup,
  deleteTagGroup,
  savingTag,
  savingTagGroup,
  deletingTagGroup,
} = useCrmTagMutations(workspaceId);
const { confirmAction } = useConfirmDialog();
const { notifySuccess, notifyError, errorText } = useSnackbar();

const tags = tagsQuery.records;
const groups = groupsQuery.records;
const loading = computed(() => tagsQuery.loading.value || groupsQuery.loading.value);
const error = computed(() => tagsQuery.error.value ?? groupsQuery.error.value);

// Sections: one per group, then tags without a group.

// The clear button sets the field to null.
const search = ref<string | null>('');
const query = computed(() => (search.value ?? '').trim().toLocaleLowerCase());
const searching = computed(() => !!query.value);

const byName = (left: { name: string }, right: { name: string }) =>
  left.name.localeCompare(right.name, undefined, { sensitivity: 'base' });

const matches = (tag: CrmTag) =>
  !query.value ||
  tag.name.toLocaleLowerCase().includes(query.value) ||
  !!tag.description?.toLocaleLowerCase().includes(query.value);

const sections = computed<CrmTagSection[]>(() => {
  const groupIds = new Set(groups.value.map((group) => group.id));
  const tagsByGroup = Map.groupBy(tags.value.filter(matches).toSorted(byName), (tag) =>
    tag.groupId && groupIds.has(tag.groupId) ? tag.groupId : null,
  );

  const all: CrmTagSection[] = [
    ...groups.value.map((group) => ({
      id: group.id,
      name: group.name,
      group,
      tags: tagsByGroup.get(group.id) ?? [],
    })),
    { id: 'ungrouped', name: 'No group', group: null, tags: tagsByGroup.get(null) ?? [] },
  ];

  // While searching, show only sections with matches. Otherwise hide an empty
  // "No group" section, but keep empty groups so tags can be added to them.
  return all.filter((section) =>
    searching.value ? section.tags.length : section.group || section.tags.length,
  );
});

const collapsed = ref(new Set<string>());

function isExpanded(section: CrmTagSection) {
  return searching.value || !collapsed.value.has(section.id);
}

function setExpanded(section: CrmTagSection, expanded: boolean) {
  const next = new Set(collapsed.value);
  if (expanded) next.delete(section.id);
  else next.add(section.id);
  collapsed.value = next;
}

watch(workspaceId, () => {
  search.value = '';
  collapsed.value = new Set();
});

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

// Tags

const tagDialog = ref(false);
const editingTag = ref<CrmTag | null>(null);
const newTagGroupId = ref<string | null>(null);

function openTag(tag?: CrmTag, groupId: string | null = null) {
  editingTag.value = tag ?? null;
  newTagGroupId.value = groupId;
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

async function moveTag(tag: CrmTag, groupId: string | null) {
  const target = groups.value.find((group) => group.id === groupId);

  await run(
    async () => {
      await saveTag({
        variables: {
          id: tag.id,
          name: tag.name,
          color: tag.color,
          description: tag.description ?? undefined,
          groupId: groupId ?? undefined,
        },
      });
      await tagsQuery.refetch();
    },
    'Could not move tag.',
    target ? `Moved “${tag.name}” to “${target.name}”.` : `Removed “${tag.name}” from its group.`,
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

// Groups

const groupDialog = ref(false);
const editingGroup = ref<CrmTagGroup | null>(null);

function openGroup(group?: CrmTagGroup) {
  editingGroup.value = group ?? null;
  groupDialog.value = true;
}

async function submitGroup(name: string) {
  const group = editingGroup.value;

  await run(
    async () => {
      await saveTagGroup({ variables: { id: group?.id, name } });
      groupDialog.value = false;
      await groupsQuery.refetch();
    },
    group ? 'Could not rename tag group.' : 'Could not create tag group.',
    group ? 'Tag group renamed.' : 'Tag group created.',
  );
}

const groupDeleteDialog = ref(false);
const deletingGroup = ref<CrmTagGroup | null>(null);
const groupImpact = ref<CrmTagGroupDeletionImpact | null>(null);
const loadingGroupImpact = ref(false);

async function removeGroup(group: CrmTagGroup) {
  deletingGroup.value = group;
  groupImpact.value = null;
  groupDeleteDialog.value = true;
  loadingGroupImpact.value = true;

  try {
    groupImpact.value = await fetchCrmTagGroupDeletionImpact(group.id, workspaceId.value);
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
  <v-container max-width="1000" class="py-8">
    <div class="d-flex align-center justify-space-between flex-wrap ga-4 mb-6">
      <div>
        <h1 class="text-headline-small font-weight-bold">Tags</h1>

        <p class="text-body-medium text-medium-emphasis mt-1">
          Label people, companies and deals. Groups keep related tags together and can limit what a
          tags field offers.
        </p>
      </div>

      <CrmSettingsWorkspaceSelect
        v-model="workspaceId"
        :workspaces="workspaces"
        :loading="workspacesLoading"
      />
    </div>

    <v-alert v-if="error" type="error" variant="tonal" class="mb-4">
      Could not load tags: {{ error.message }}

      <template #append>
        <v-btn size="small" variant="text" class="text-none" @click="refetchAll()">Retry</v-btn>
      </template>
    </v-alert>

    <div class="d-flex align-center flex-wrap ga-2 mb-4">
      <v-text-field
        v-model="search"
        placeholder="Search tags"
        prepend-inner-icon="mdi-magnify"
        density="compact"
        variant="outlined"
        hide-details
        clearable
        class="search"
      />

      <v-spacer />

      <v-btn
        variant="tonal"
        class="text-none"
        prepend-icon="mdi-folder-plus-outline"
        @click="openGroup()"
      >
        New group
      </v-btn>

      <v-btn color="primary" class="text-none" prepend-icon="mdi-plus" @click="openTag()">
        New tag
      </v-btn>
    </div>

    <v-card border rounded="lg" elevation="0">
      <v-skeleton-loader
        v-if="loading && !tags.length && !groups.length"
        type="list-item, list-item, list-item"
      />

      <div v-else-if="!tags.length && !groups.length" class="empty text-center pa-10">
        <v-icon icon="mdi-tag-multiple-outline" size="40" class="text-medium-emphasis mb-3" />

        <h2 class="text-title-medium font-weight-medium">No tags yet</h2>

        <p class="text-body-medium text-medium-emphasis mt-1 mb-4">
          Create tags to sort people, companies and deals by role, urgency, ICP or anything else.
        </p>

        <v-btn color="primary" class="text-none" prepend-icon="mdi-plus" @click="openTag()">
          New tag
        </v-btn>
      </div>

      <p
        v-else-if="!sections.length"
        class="text-body-medium text-medium-emphasis text-center pa-8 mb-0"
      >
        No tags match “{{ search?.trim() }}”.
      </p>

      <template v-for="(section, index) in sections" v-else :key="section.id">
        <v-divider v-if="index" />

        <CrmTagGroupSection
          :section="section"
          :groups="groups"
          :expanded="isExpanded(section)"
          @update:expanded="setExpanded(section, $event)"
          @add-tag="openTag(undefined, $event.group?.id ?? null)"
          @edit-tag="openTag"
          @delete-tag="removeTag"
          @move-tag="moveTag"
          @rename-group="openGroup"
          @delete-group="removeGroup"
        />
      </template>
    </v-card>

    <CrmTagDialog
      v-model:open="tagDialog"
      :tag="editingTag"
      :groups="groups"
      :default-group-id="newTagGroupId"
      :saving="savingTag"
      @save="submitTag"
    />

    <CrmTagGroupDialog
      v-model:open="groupDialog"
      :group="editingGroup"
      :saving="savingTagGroup"
      @save="submitGroup"
    />

    <CrmTagGroupDeleteDialog
      v-model:open="groupDeleteDialog"
      :group="deletingGroup"
      :impact="groupImpact"
      :loading="loadingGroupImpact"
      :deleting="deletingTagGroup"
      @confirm="confirmRemoveGroup"
    />
  </v-container>
</template>

<style scoped>
.search {
  max-width: 320px;
}

.empty {
  max-width: 440px;
  margin: 0 auto;
}
</style>
