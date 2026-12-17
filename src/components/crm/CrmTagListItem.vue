<script setup lang="ts">
import { computed } from 'vue';
import type { CrmTag, CrmTagGroup } from '@/types/crm/data';

const props = defineProps<{
  tag: CrmTag;
  groups: CrmTagGroup[];
}>();

const emit = defineEmits<{
  edit: [tag: CrmTag];
  delete: [tag: CrmTag];
  move: [tag: CrmTag, groupId: string | null];
}>();

const pluralize = (count: number, singular: string, plural: string) =>
  `${count} ${count === 1 ? singular : plural}`;

// Only the places the tag is used, so an unused tag reads as such.
const usage = computed(() => {
  const parts = [
    props.tag.peopleCount && pluralize(props.tag.peopleCount, 'person', 'people'),
    props.tag.companiesCount && pluralize(props.tag.companiesCount, 'company', 'companies'),
    props.tag.dealsCount && pluralize(props.tag.dealsCount, 'deal', 'deals'),
    props.tag.fieldValuesCount && `${props.tag.fieldValuesCount} in tags fields`,
  ].filter(Boolean);

  return parts.length ? parts.join(' · ') : 'Not used';
});

const moveTargets = computed(() => [
  ...props.groups
    .filter((group) => group.id !== props.tag.groupId)
    .map((group) => ({ id: group.id as string | null, name: group.name })),
  ...(props.tag.groupId ? [{ id: null, name: 'No group' }] : []),
]);
</script>

<template>
  <v-list-item
    :title="tag.name"
    :subtitle="tag.description ?? undefined"
    :aria-label="`Edit ${tag.name}`"
    class="tag-row"
    @click="emit('edit', tag)"
  >
    <template #prepend>
      <v-avatar :color="tag.color" size="12" class="mr-4" />
    </template>

    <template #append>
      <span class="text-body-medium text-medium-emphasis text-no-wrap mr-2">
        {{ usage }}
      </span>

      <v-menu location="bottom end">
        <template #activator="{ props: menuProps }">
          <v-btn
            v-bind="menuProps"
            icon="mdi-dots-vertical"
            variant="text"
            size="small"
            :aria-label="`Actions for ${tag.name}`"
            @click.stop
          />
        </template>

        <v-list density="compact" min-width="220" max-height="420">
          <v-list-item prepend-icon="mdi-pencil-outline" title="Edit" @click="emit('edit', tag)" />

          <template v-if="moveTargets.length">
            <v-divider class="my-1" />

            <v-list-subheader>Move to</v-list-subheader>

            <v-list-item
              v-for="target in moveTargets"
              :key="target.id ?? 'none'"
              :prepend-icon="target.id ? 'mdi-folder-outline' : 'mdi-folder-remove-outline'"
              :title="target.name"
              @click="emit('move', tag, target.id)"
            />
          </template>

          <v-divider class="my-1" />

          <v-list-item
            prepend-icon="mdi-delete-outline"
            title="Delete"
            base-color="error"
            @click="emit('delete', tag)"
          />
        </v-list>
      </v-menu>
    </template>
  </v-list-item>
</template>

<style scoped>
.tag-row {
  min-height: 56px;
}
</style>
