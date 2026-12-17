<script setup lang="ts">
import { ref, watch } from 'vue';
import type { CrmTagGroup } from '@/types/crm/data';

const props = defineProps<{
  /** The group to rename, or null to create one. */
  group: CrmTagGroup | null;
  saving: boolean;
}>();

const isOpen = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ save: [name: string] }>();
const name = ref('');

watch(isOpen, (open) => {
  if (open) name.value = props.group?.name ?? '';
});

function save() {
  const value = name.value.trim();
  if (value) emit('save', value);
}
</script>

<template>
  <v-dialog v-model="isOpen" max-width="420">
    <v-card :title="group ? 'Rename group' : 'New tag group'">
      <v-form @submit.prevent="save">
        <v-card-text>
          <v-text-field
            v-model="name"
            label="Group name"
            :hint="group ? undefined : 'For example: Lead temperature, Persona or Industry.'"
            :persistent-hint="!group"
            variant="outlined"
            autofocus
          />
        </v-card-text>

        <v-card-actions>
          <v-spacer />

          <v-btn variant="text" class="text-none" @click="isOpen = false">Cancel</v-btn>

          <v-btn
            type="submit"
            color="primary"
            variant="flat"
            class="text-none"
            :loading="saving"
            :disabled="!name.trim()"
          >
            {{ group ? 'Save' : 'Create group' }}
          </v-btn>
        </v-card-actions>
      </v-form>
    </v-card>
  </v-dialog>
</template>
