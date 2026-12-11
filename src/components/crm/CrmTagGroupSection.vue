<script setup lang="ts">
import CrmTagListItem from '@/components/crm/CrmTagListItem.vue';
import type { CrmTag, CrmTagSection } from '@/types/crm/data';

defineProps<{ section: CrmTagSection }>();

const emit = defineEmits<{
  editTag: [tag: CrmTag];
  deleteTag: [tag: CrmTag];
  deleteGroup: [section: CrmTagSection];
}>();
</script>

<template>
  <section>
    <div class="d-flex align-center justify-space-between ga-2 mb-2">
      <h3 class="text-subtitle-1 font-weight-medium">{{ section.name }}</h3>

      <v-btn
        v-if="section.group"
        size="small"
        variant="text"
        color="error"
        prepend-icon="mdi-delete-outline"
        @click="emit('deleteGroup', section)"
      >
        Delete group
      </v-btn>
    </div>

    <v-list v-if="section.tags.length" lines="two" border rounded="lg">
      <CrmTagListItem
        v-for="tag in section.tags"
        :key="tag.id"
        :tag="tag"
        @edit="emit('editTag', $event)"
        @delete="emit('deleteTag', $event)"
      />
    </v-list>

    <p v-else class="text-body-2 text-medium-emphasis">No tags in this group yet.</p>
  </section>
</template>
