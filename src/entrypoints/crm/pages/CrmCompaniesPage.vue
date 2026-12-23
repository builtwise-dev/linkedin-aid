<script setup lang="ts">
import CrmObjectViews from '@/entrypoints/crm/components/CrmObjectViews.vue';
import { useCrmCompaniesList } from '@/composables/crm/useCrmCompaniesList';
import { useCrmObjectViewRoute } from '@/composables/crm/useCrmObjectViewRoute';
import type { CrmViewRecord } from '@/composables/crm/crmViewQuery';

const {
  objectId,
  recordLabel,
  defaultLayout,
  defaultGroupBy,
  defaultVisibleFields,
  viewFields,
  viewRecords,
  loading,
  error,
  retry,
  removingCompany,
  removeCompany,
  removeCompanies,
  updateField,
} = useCrmCompaniesList();

const { viewId, openView } = useCrmObjectViewRoute('companies');

function recordSubtitle(record: CrmViewRecord) {
  return [record.industry, record.location].filter(Boolean).join(' · ');
}

async function removeSelected(records: Array<Record<string, unknown>>, clear: () => void) {
  const removed = await removeCompanies(records.map((record) => String(record.id)));
  if (removed) clear();
}
</script>

<template>
  <CrmObjectViews
    :object-id="objectId"
    :view-id="viewId"
    object-label="Companies"
    object-icon="mdi-domain"
    :record-label="recordLabel"
    :record-subtitle="recordSubtitle"
    :fields="viewFields"
    :records="viewRecords"
    :default-layout="defaultLayout"
    :default-group-by="defaultGroupBy"
    :default-visible-fields="defaultVisibleFields"
    :loading="loading"
    :error="error?.message ?? ''"
    empty-message="Save a company from LinkedIn to add it here."
    @retry="retry"
    @open-view="openView"
    @update-record-field="updateField"
  >
    <template #record-name="{ record, label, subtitle }">
      <div class="d-flex align-center ga-3">
        <v-avatar color="primary" variant="tonal" rounded="lg" size="32">
          <v-img v-if="record.logoUrl" :src="String(record.logoUrl)" cover />

          <v-icon v-else icon="mdi-domain" size="small" />
        </v-avatar>

        <div class="min-width-0">
          <div class="font-weight-medium text-truncate">{{ label }}</div>

          <div
            v-if="subtitle"
            class="text-body-small text-medium-emphasis text-truncate company-subtitle"
          >
            {{ subtitle }}
          </div>
        </div>
      </div>
    </template>

    <template #bulk-actions="{ records, clear }">
      <v-btn
        color="error"
        variant="text"
        prepend-icon="mdi-domain-remove"
        class="text-none"
        :loading="removingCompany"
        @click="removeSelected(records, clear)"
      >
        Remove from CRM
      </v-btn>
    </template>

    <template #actions="{ record }">
      <v-menu location="bottom end">
        <template #activator="{ props: menuProps }">
          <v-btn
            v-bind="menuProps"
            icon="mdi-dots-horizontal"
            variant="text"
            size="small"
            aria-label="Company actions"
          />
        </template>

        <v-list density="compact">
          <v-list-item
            prepend-icon="mdi-domain-remove"
            title="Remove from CRM"
            base-color="error"
            :disabled="removingCompany"
            @click="removeCompany(String(record.id))"
          />
        </v-list>
      </v-menu>
    </template>
  </CrmObjectViews>
</template>

<style scoped>
.company-subtitle {
  max-width: 280px;
}

.min-width-0 {
  min-width: 0;
}
</style>
