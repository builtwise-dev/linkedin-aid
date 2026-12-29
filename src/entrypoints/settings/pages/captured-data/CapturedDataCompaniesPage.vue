<script lang="ts" setup>
import { computed, ref } from 'vue';
import { db } from '@/db/schema';
import { useCapturedData } from '@/composables/captured-data/useCapturedData';
import { useCapturedEntityList } from '@/composables/captured-data/useCapturedEntityList';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import CompanyPreview from '@/components/companies/CompanyPreview.vue';
import type { Company } from '@/types/linkedin/company/company';

const { searchQuery, companies, openDetail } = useCapturedData();

const {
  page,
  pageCount,
  paginatedEntities: paginatedCompanies,
  selectedIds: selectedUrns,
  toggleSelection,
  clearSelection,
  allSelected,
} = useCapturedEntityList(companies, searchQuery, (company) => company.entityUrn);

const isCompaniesDense = ref(true);

const companyViewMode = computed({
  get: () => (isCompaniesDense.value ? 'dense' : 'detailed'),
  set: (val) => (isCompaniesDense.value = val === 'dense'),
});

const { confirmAction } = useConfirmDialog();
const { notifySuccess } = useSnackbar();

const clearCompanies = async () => {
  if (
    await confirmAction({
      title: 'Clear all stored companies?',
      message: 'All saved company records will be permanently removed from this device.',
      confirmText: 'Clear',
    })
  ) {
    await db.companies.clear();
    clearSelection();
    notifySuccess('Companies cleared.');
  }
};

const clearSelectedCompanies = async () => {
  const urns = Array.from(selectedUrns.value);
  if (urns.length === 0) return;
  if (
    await confirmAction({
      title: `Clear ${urns.length} selected companies?`,
      message: `The ${urns.length} selected companies will be permanently removed from this device.`,
      confirmText: 'Clear',
    })
  ) {
    await db.companies.bulkDelete(urns);
    clearSelection();
    notifySuccess(`${urns.length} companies cleared.`);
  }
};
</script>

<template>
  <div>
    <div class="d-flex align-center ga-2 mb-3">
      <v-checkbox
        v-model="allSelected"
        label="Select All"
        hide-details
        density="compact"
        color="#0073b1"
      />

      <div class="view-options">
        <span class="view-label mr-2">View:</span>
        <v-btn-toggle
          v-model="companyViewMode"
          mandatory
          density="compact"
          variant="outlined"
          color="#0073b1"
        >
          <v-btn value="dense" size="x-small">Compact</v-btn>
          <v-btn value="detailed" size="x-small">Detailed</v-btn>
        </v-btn-toggle>
      </div>

      <v-spacer />
      <v-btn
        color="error"
        variant="outlined"
        size="small"
        class="mr-2"
        :disabled="selectedUrns.size === 0"
        @click="clearSelectedCompanies"
      >
        Clear Selected ({{ selectedUrns.size }})
      </v-btn>
      <v-btn color="error" size="small" :disabled="companies.length === 0" @click="clearCompanies">
        Clear All
      </v-btn>
    </div>

    <div v-if="companies.length > 0">
      <div class="company-list">
        <template v-for="(company, index) in paginatedCompanies" :key="company.entityUrn">
          <CompanyPreview
            :company="company"
            selectable
            :dense="isCompaniesDense"
            :selected="selectedUrns.has(company.entityUrn)"
            show-expiration
            @update:selected="(val) => toggleSelection(company.entityUrn, val)"
          >
            <template #actions="{ company: slotCompany }">
              <v-menu transition="scale-transition" contained @click.stop>
                <template #activator="{ props }">
                  <v-btn
                    icon="mdi-dots-vertical"
                    density="comfortable"
                    v-bind="props"
                    variant="text"
                  />
                </template>

                <v-list density="compact">
                  <v-list-item
                    prepend-icon="mdi-note-text-outline"
                    @click.stop="openDetail(slotCompany as Company)"
                  >
                    <v-list-item-title>View full info</v-list-item-title>
                  </v-list-item>
                </v-list>
              </v-menu>
            </template>
          </CompanyPreview>

          <template v-if="index < paginatedCompanies.length - 1">
            <div v-if="isCompaniesDense" class="pt-2"></div>
            <v-divider v-else class="my-1" />
          </template>
        </template>
      </div>

      <v-pagination
        v-model="page"
        :length="pageCount"
        :total-visible="5"
        density="compact"
        class="mt-4"
      ></v-pagination>
    </div>
    <div v-else class="empty-state">No companies stored.</div>
  </div>
</template>

<style scoped>
.view-options {
  display: flex;
  align-items: center;
  gap: 4px;
  padding-left: 12px;
  border-left: 1px solid #eee;
}

.view-label {
  font-size: 0.75rem;
  font-weight: 600;
  color: #64748b;
}

.company-list {
  display: flex;
  flex-direction: column;
}

.empty-state {
  text-align: center;
  padding: 24px;
  color: #999;
  background: #fafafa;
  border-radius: 4px;
}
</style>
