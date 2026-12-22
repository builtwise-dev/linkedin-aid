<script setup lang="ts">
import { ref, watch } from 'vue';
import type { PipelineFormValues } from '@/types/crm/deals';

const props = defineProps<{
  creating: boolean;
  /** Stage names the form starts with. */
  initialStages: string[];
}>();

const isOpen = defineModel<boolean>('open', { required: true });
const name = ref('');
const stagesText = ref('');

watch(isOpen, (open) => {
  if (!open) return;

  name.value = '';
  stagesText.value = props.initialStages.join('\n');
});

const emit = defineEmits<{ create: [values: PipelineFormValues] }>();

function create() {
  const stages = stagesText.value
    .split('\n')
    .map((stage) => stage.trim())
    .filter(Boolean);
  emit('create', { name: name.value.trim(), stages });
}
</script>

<template>
  <v-dialog v-model="isOpen" max-width="560">
    <v-card title="Create pipeline">
      <v-card-text>
        <v-text-field v-model="name" label="Pipeline name" variant="outlined" class="mb-2" />
        <v-textarea
          v-model="stagesText"
          label="Stages, one per line"
          rows="8"
          hint="Include a Closed won and a Closed lost stage for the final outcomes."
          persistent-hint
          variant="outlined"
        />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="isOpen = false">Cancel</v-btn>
        <v-btn color="primary" :loading="creating" :disabled="!name.trim()" @click="create">
          Create pipeline
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
