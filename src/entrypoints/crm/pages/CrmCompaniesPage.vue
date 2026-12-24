<script setup lang="ts">
import { computed } from 'vue';
import CrmObjectViews from '@/entrypoints/crm/components/CrmObjectViews.vue';
import { useCrmCompaniesList } from '@/composables/crm/useCrmCompaniesList';
import { useCrmObjectViewRoute } from '@/composables/crm/useCrmObjectViewRoute';
import type { CrmViewRecord } from '@/composables/crm/crmViewQuery';

const {
  showAll,
  backgroundCount,
  setTracked,
  trackingCompanies,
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

const emptyMessage = computed(() =>
  backgroundCount.value && !showAll.value
    ? 'Save a company from LinkedIn, or turn on “All companies” to see the ones from people’s job history.'
    : 'Save a company from LinkedIn to add it here.',
);

function idsOf(records: CrmViewRecord[], isTracked: boolean) {
  return records
    .filter((record) => record.isTracked === isTracked)
    .map((record) => String(record.id));
}

async function setSelectedTracked(records: CrmViewRecord[], isTracked: boolean, clear: () => void) {
  if (await setTracked(idsOf(records, !isTracked), isTracked)) clear();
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
    :empty-message="emptyMessage"
    @retry="retry"
    @open-view="openView"
    @update-record-field="updateField"
  >
    <template #header-actions>
      <v-switch
        v-if="backgroundCount || showAll"
        v-model="showAll"
        label="All companies"
        :title="`Also show ${backgroundCount} from people’s job history`"
        color="primary"
        density="compact"
        hide-details
        class="flex-0-0"
      />
    </template>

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

        <v-chip
          v-if="!record.isTracked"
          size="x-small"
          variant="tonal"
          title="Only appears in people’s job history"
          class="flex-shrink-0"
        >
          Background
        </v-chip>
      </div>
    </template>

    <template #bulk-actions="{ records, clear }">
      <v-btn
        v-if="idsOf(records, false).length"
        variant="text"
        prepend-icon="mdi-domain-plus"
        class="text-none"
        :loading="trackingCompanies"
        @click="setSelectedTracked(records, true, clear)"
      >
        Add to my companies
      </v-btn>

      <v-btn
        v-if="idsOf(records, true).length"
        variant="text"
        prepend-icon="mdi-archive-arrow-down-outline"
        class="text-none"
        :loading="trackingCompanies"
        @click="setSelectedTracked(records, false, clear)"
      >
        Move to background
      </v-btn>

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
            v-if="record.isTracked"
            prepend-icon="mdi-archive-arrow-down-outline"
            title="Move to background"
            :disabled="trackingCompanies"
            @click="setTracked([String(record.id)], false)"
          />

          <v-list-item
            v-else
            prepend-icon="mdi-domain-plus"
            title="Add to my companies"
            :disabled="trackingCompanies"
            @click="setTracked([String(record.id)], true)"
          />

          <v-divider class="my-1" />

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
