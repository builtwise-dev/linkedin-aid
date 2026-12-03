<script setup lang="ts">
import type { DealPipeline } from '@/types/crm/deals';

defineProps<{
  pipelines: DealPipeline[];
  activePipeline?: DealPipeline;
  dealCount: number;
  companyCount: number;
  deletingPipeline: boolean;
}>();

const selectedPipelineId = defineModel<string>({ required: true });

const emit = defineEmits<{
  createPipeline: [];
  deletePipeline: [];
  createDeal: [];
}>();
</script>

<template>
  <div class="d-flex align-center ga-3 mb-5 flex-wrap">
    <v-select
      v-model="selectedPipelineId"
      :items="pipelines"
      item-title="name"
      item-value="id"
      label="Pipeline"
      density="compact"
      variant="outlined"
      hide-details
      class="pipeline-select"
    />
    <v-btn prepend-icon="mdi-plus" variant="outlined" @click="emit('createPipeline')">
      New pipeline
    </v-btn>
    <v-tooltip
      v-if="activePipeline && !activePipeline.isDefault"
      text="Move or delete all deals in this pipeline to enable deletion."
      :disabled="dealCount === 0"
    >
      <template #activator="{ props }">
        <span v-bind="props" class="d-inline-flex">
          <v-btn
            prepend-icon="mdi-delete-outline"
            variant="text"
            color="error"
            :disabled="dealCount > 0"
            :loading="deletingPipeline"
            @click="emit('deletePipeline')"
          >
            Delete pipeline
          </v-btn>
        </span>
      </template>
    </v-tooltip>
    <v-spacer />
    <v-btn
      color="primary"
      prepend-icon="mdi-plus"
      :disabled="!activePipeline || !companyCount"
      @click="emit('createDeal')"
    >
      New deal
    </v-btn>
  </div>
</template>

<style scoped>
.pipeline-select {
  max-width: 280px;
}
</style>
