<script setup lang="ts">
import { ref } from 'vue';
import type { PipelineFormValues } from '@/types/crm/deals';

defineProps<{ creating: boolean }>();

const isOpen = defineModel<boolean>('open', { required: true });
const name = ref('');
const stagesText = ref('New Opportunity\nQualified\nDiscovery\nProposal\nNegotiation\nWon\nLost');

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
          hint="Include stages named Won and Lost for terminal outcomes."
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
