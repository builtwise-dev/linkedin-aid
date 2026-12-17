<script setup lang="ts">
import { reactive, watch } from 'vue';
import CrmTagColorPicker from '@/components/crm/CrmTagColorPicker.vue';
import { defaultCrmTagColor } from '@/constants/crm-tag-colors';
import type { CrmTag, CrmTagFormValues, CrmTagGroup } from '@/types/crm/data';

const props = defineProps<{
  tag: CrmTag | null;
  groups: CrmTagGroup[];
  saving: boolean;
  /** Group preselected for a new tag. */
  defaultGroupId?: string | null;
}>();

const isOpen = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ save: [values: CrmTagFormValues] }>();
const form = reactive<CrmTagFormValues>({
  name: '',
  color: defaultCrmTagColor,
  description: '',
  groupId: null,
});

watch(isOpen, (open) => {
  if (!open) return;
  form.name = props.tag?.name ?? '';
  form.color = props.tag?.color ?? defaultCrmTagColor;
  form.description = props.tag?.description ?? '';
  form.groupId = (props.tag ? props.tag.groupId : props.defaultGroupId) ?? null;
});

function save() {
  if (!form.name.trim()) return;
  emit('save', { ...form });
}
</script>

<template>
  <v-dialog v-model="isOpen" max-width="520">
    <v-card :title="tag ? 'Edit tag' : 'New tag'">
      <v-form @submit.prevent="save">
        <v-card-text class="d-flex flex-column ga-3">
          <v-text-field v-model="form.name" label="Name" variant="outlined" autofocus />

          <v-textarea
            v-model="form.description"
            label="Description (optional)"
            rows="2"
            variant="outlined"
          />

          <v-select
            v-model="form.groupId"
            :items="groups"
            item-title="name"
            item-value="id"
            label="Group"
            placeholder="No group"
            persistent-placeholder
            variant="outlined"
            clearable
          />

          <CrmTagColorPicker v-model="form.color" />
        </v-card-text>

        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="isOpen = false">Cancel</v-btn>

          <v-btn type="submit" color="primary" :loading="saving" :disabled="!form.name.trim()">
            {{ tag ? 'Save' : 'Create tag' }}
          </v-btn>
        </v-card-actions>
      </v-form>
    </v-card>
  </v-dialog>
</template>
