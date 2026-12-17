<script setup lang="ts">
import { formatCrmDate } from '@/composables/crm/formatCrmDate';
import { useCrmCompaniesList } from '@/composables/crm/useCrmCompaniesList';

const {
  companies,
  loading,
  error,
  refetch,
  rows,
  virtualizer,
  removingCompany,
  lifecycleOptions,
  classificationOptions,
  setLifecycle,
  setClassification,
  removeCompany,
} = useCrmCompaniesList();
</script>

<template>
  <v-card title="Companies" class="mb-4">
    <v-alert v-if="error" type="error" variant="tonal" class="ma-4">
      Could not load companies: {{ error.message }}
      <v-btn size="small" variant="text" @click="refetch()">Retry</v-btn>
    </v-alert>
    <v-skeleton-loader
      v-else-if="loading"
      type="list-item-two-line, list-item-two-line, list-item-two-line"
    />
    <v-list
      v-else-if="companies.length"
      lines="two"
      class="virtual-list"
      :style="{ height: `${virtualizer.getTotalSize()}px` }"
    >
      <div
        v-for="virtualRow in virtualizer.getVirtualItems()"
        :key="String(virtualRow.key)"
        :data-index="virtualRow.index"
        :ref="(element) => element && virtualizer.measureElement(element as Element)"
        class="virtual-list__row"
        :style="{ transform: `translateY(${virtualRow.start}px)` }"
      >
        <v-list-item
          v-for="company in rows[virtualRow.index] ? [rows[virtualRow.index].original] : []"
          :key="company.id"
        >
          <template #prepend>
            <v-avatar rounded="lg" color="primary" variant="tonal" class="mr-3">
              <v-img v-if="company.logoUrl" :src="company.logoUrl" cover />
              <v-icon v-else icon="mdi-domain" />
            </v-avatar>
          </template>
          <v-list-item-title>{{ company.name }}</v-list-item-title>
          <v-list-item-subtitle>
            {{
              [company.industry, company.location].filter(Boolean).join(' · ') ||
              company.linkedinUrn
            }}
            · {{ company.peopleCount ?? 0 }} people
          </v-list-item-subtitle>
          <template #append>
            <div class="d-flex align-center ga-3">
              <div class="company-status-grid">
                <v-select
                  :model-value="company.lifecycleStage"
                  :items="lifecycleOptions"
                  label="Lifecycle"
                  density="compact"
                  variant="outlined"
                  hide-details
                  @update:model-value="setLifecycle(company.id, $event)"
                />
                <v-select
                  :model-value="company.accountClassification"
                  :items="classificationOptions"
                  label="Classification"
                  density="compact"
                  variant="outlined"
                  hide-details
                  @update:model-value="setClassification(company.id, $event)"
                />
              </div>
              <div class="text-body-small text-medium-emphasis">
                {{ formatCrmDate(company.updatedAt) }}
              </div>
              <v-btn
                size="small"
                variant="text"
                color="error"
                :loading="removingCompany"
                aria-label="Remove company from CRM"
                @click="removeCompany(company.id)"
              >
                Remove
              </v-btn>
            </div>
          </template>
        </v-list-item>
      </div>
    </v-list>
    <v-card-text v-else-if="!loading" class="text-medium-emphasis">No companies yet.</v-card-text>
  </v-card>
</template>

<style scoped>
.virtual-list {
  position: relative;
  display: block;
}

.virtual-list__row {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
}

.company-status-grid {
  display: grid;
  grid-template-columns: repeat(2, 150px);
  gap: 8px;
}

@media (max-width: 1100px) {
  .company-status-grid {
    grid-template-columns: 1fr;
  }
}
</style>
