<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { CrmTagGroup, CrmTagGroupDeletionImpact } from '@/types/crm/data';

const props = defineProps<{
  group: CrmTagGroup | null;
  impact: CrmTagGroupDeletionImpact | null;
  loading: boolean;
  deleting: boolean;
}>();

const isOpen = defineModel<boolean>('open', { required: true });

const emit = defineEmits<{
  confirm: [deleteTags: boolean];
}>();

const deleteTags = ref(false);

watch(isOpen, (open) => {
  if (open) deleteTags.value = false;
});

const plural = (count: number, singular: string, pluralForm: string) =>
  `${count} ${count === 1 ? singular : pluralForm}`;

const tagCount = computed(() => props.impact?.tagCount ?? 0);

const tagsText = computed(() => plural(tagCount.value, 'tag', 'tags'));

const assignmentsText = computed(() =>
  plural(props.impact?.assignmentCount ?? 0, 'assignment', 'assignments'),
);
</script>

<template>
  <v-dialog v-model="isOpen" max-width="520">
    <v-card :title="group ? `Delete the “${group.name}” group?` : 'Delete group?'">
      <v-card-text class="d-flex flex-column ga-4">
        <v-skeleton-loader v-if="loading || !impact" type="paragraph" />

        <template v-else>
          <p class="text-body-medium">
            <template v-if="!tagCount">The group has no tags.</template>

            <template v-else-if="deleteTags">
              Its {{ tagsText }} will be deleted and removed from records ({{ assignmentsText }}).
            </template>

            <template v-else>
              Its {{ tagsText }} will stay in your workspace without a group.
            </template>
          </p>

          <v-alert
            v-if="impact.fields.length"
            type="warning"
            variant="tonal"
            density="compact"
            icon="mdi-form-select"
          >
            <p class="text-body-medium mb-2">
              These fields are limited to this group and will allow all tags:
            </p>

            <ul class="field-list text-body-medium">
              <li v-for="field in impact.fields" :key="field.id">
                {{ field.objectLabel }} → {{ field.label }}
              </li>
            </ul>
          </v-alert>

          <v-checkbox
            v-if="tagCount"
            v-model="deleteTags"
            :label="`Also delete its ${tagsText}`"
            color="error"
            density="compact"
            hide-details
          />
        </template>
      </v-card-text>

      <v-card-actions>
        <v-spacer />

        <v-btn variant="text" class="text-none" @click="isOpen = false">Cancel</v-btn>

        <v-btn
          color="error"
          variant="flat"
          class="text-none"
          :disabled="loading || !impact"
          :loading="deleting"
          @click="emit('confirm', deleteTags)"
        >
          {{ deleteTags ? 'Delete group and tags' : 'Delete group' }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.field-list {
  padding-left: 20px;
}
</style>
