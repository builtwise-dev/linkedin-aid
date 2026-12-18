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
  <div class="d-flex align-center ga-2">
    <v-select
      v-model="selectedPipelineId"
      :items="pipelines"
      item-title="name"
      item-value="id"
      prefix="Pipeline"
      density="compact"
      variant="outlined"
      hide-details
      class="pipeline-select"
    />

    <v-menu location="bottom end">
      <template #activator="{ props: menuProps }">
        <v-btn
          v-bind="menuProps"
          icon="mdi-cog-outline"
          variant="text"
          density="comfortable"
          aria-label="Pipeline options"
          title="Pipeline options"
        />
      </template>

      <v-list density="compact">
        <v-list-item prepend-icon="mdi-plus" title="New pipeline" @click="emit('createPipeline')" />

        <template v-if="activePipeline && !activePipeline.isDefault">
          <v-divider class="my-1" />

          <v-list-item
            prepend-icon="mdi-delete-outline"
            title="Delete pipeline"
            :subtitle="dealCount > 0 ? 'Move or delete its deals first' : undefined"
            base-color="error"
            :disabled="dealCount > 0 || deletingPipeline"
            @click="emit('deletePipeline')"
          />
        </template>
      </v-list>
    </v-menu>

    <v-tooltip
      text="Save a company from LinkedIn before creating a deal."
      :disabled="!!companyCount"
    >
      <template #activator="{ props: tooltipProps }">
        <span v-bind="tooltipProps" class="d-inline-flex">
          <v-btn
            color="primary"
            variant="flat"
            prepend-icon="mdi-plus"
            class="text-none"
            :disabled="!activePipeline || !companyCount"
            @click="emit('createDeal')"
          >
            New deal
          </v-btn>
        </span>
      </template>
    </v-tooltip>
  </div>
</template>

<style scoped>
.pipeline-select {
  min-width: 220px;
  max-width: 280px;
}
</style>
