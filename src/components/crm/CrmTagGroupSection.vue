<script setup lang="ts">
import CrmTagListItem from '@/components/crm/CrmTagListItem.vue';
import type { CrmTag, CrmTagGroup, CrmTagSection } from '@/types/crm/data';

defineProps<{
  section: CrmTagSection;
  groups: CrmTagGroup[];
}>();

const expanded = defineModel<boolean>('expanded', { default: true });

const emit = defineEmits<{
  addTag: [section: CrmTagSection];
  editTag: [tag: CrmTag];
  deleteTag: [tag: CrmTag];
  moveTag: [tag: CrmTag, groupId: string | null];
  renameGroup: [group: CrmTagGroup];
  deleteGroup: [group: CrmTagGroup];
}>();
</script>

<template>
  <section>
    <div class="section-header d-flex align-center ga-1 pl-2 pr-3 bg-surface-light">
      <v-btn
        :icon="expanded ? 'mdi-chevron-down' : 'mdi-chevron-right'"
        :aria-label="expanded ? `Collapse ${section.name}` : `Expand ${section.name}`"
        :aria-expanded="expanded"
        variant="text"
        size="small"
        @click="expanded = !expanded"
      />

      <h2
        class="text-title-small font-weight-medium"
        :class="{ 'text-medium-emphasis': !section.group }"
      >
        {{ section.name }}
      </h2>

      <span class="text-label-medium text-medium-emphasis ml-1">{{ section.tags.length }}</span>

      <v-spacer />

      <v-tooltip :text="`Add a tag to ${section.name}`" location="top">
        <template #activator="{ props: tooltipProps }">
          <v-btn
            v-bind="tooltipProps"
            icon="mdi-plus"
            variant="text"
            size="small"
            :aria-label="`Add a tag to ${section.name}`"
            @click="emit('addTag', section)"
          />
        </template>
      </v-tooltip>

      <v-menu v-if="section.group" location="bottom end">
        <template #activator="{ props: menuProps }">
          <v-btn
            v-bind="menuProps"
            icon="mdi-dots-vertical"
            variant="text"
            size="small"
            :aria-label="`Actions for ${section.name}`"
          />
        </template>

        <v-list density="compact" min-width="180">
          <v-list-item
            prepend-icon="mdi-pencil-outline"
            title="Rename"
            @click="emit('renameGroup', section.group)"
          />

          <v-list-item
            prepend-icon="mdi-delete-outline"
            title="Delete group"
            base-color="error"
            @click="emit('deleteGroup', section.group)"
          />
        </v-list>
      </v-menu>
    </div>

    <v-expand-transition>
      <div v-show="expanded">
        <v-list v-if="section.tags.length" class="py-0">
          <template v-for="(tag, index) in section.tags" :key="tag.id">
            <v-divider v-if="index" />

            <CrmTagListItem
              :tag="tag"
              :groups="groups"
              @edit="emit('editTag', $event)"
              @delete="emit('deleteTag', $event)"
              @move="(moved, groupId) => emit('moveTag', moved, groupId)"
            />
          </template>
        </v-list>

        <div v-else class="d-flex align-center ga-2 px-6 py-4">
          <span class="text-body-medium text-medium-emphasis">No tags in this group yet.</span>

          <v-btn
            variant="text"
            size="small"
            class="text-none"
            prepend-icon="mdi-plus"
            @click="emit('addTag', section)"
          >
            Add tag
          </v-btn>
        </div>
      </div>
    </v-expand-transition>
  </section>
</template>

<style scoped>
.section-header {
  min-height: 44px;
}
</style>
