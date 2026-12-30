<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import CrmCompanyMergeDialog from '@/components/crm/CrmCompanyMergeDialog.vue';
import CrmCompanyReviewDialog from '@/components/crm/CrmCompanyReviewDialog.vue';
import CrmLinkedInMenuItems from '@/entrypoints/app/components/CrmLinkedInMenuItems.vue';
import CrmObjectViews from '@/entrypoints/app/components/CrmObjectViews.vue';
import { COMPANY_REVIEW_QUERY, useCrmCompaniesList } from '@/composables/crm/useCrmCompaniesList';
import { useCrmCompanyReview } from '@/composables/crm/useCrmCompanyReview';
import { useCrmObjectViewRoute } from '@/composables/crm/useCrmObjectViewRoute';
import type { CrmViewField, CrmViewRecord } from '@/composables/crm/crmViewQuery';
import { getCompanyLinkedInLinks } from '@/helpers/crm-linkedin-links-helper';
import { getCompanyMissingInfo } from '@/helpers/crm-missing-info-helper';
import type { CrmCompany } from '@/types/crm/data';

const {
  companies,
  refetch,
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
  resetField,
} = useCrmCompaniesList();

const { viewId, openView } = useCrmObjectViewRoute('companies');

const {
  duplicates,
  positions,
  reviewCount,
  saving,
  mergeCompanies,
  separateCompany,
  dismissDuplicate,
  resolvePosition,
} = useCrmCompanyReview(refetch);

/** View records keep the properties of the company they show. */
function linkedInLinks(record: CrmViewRecord) {
  return getCompanyLinkedInLinks(record as Partial<CrmCompany>);
}

/** Basic info that opening the record in Sales Navigator would add. */
function missingInfo(record: CrmViewRecord) {
  if (!linkedInLinks(record).salesNavigator) return [];

  return getCompanyMissingInfo(record as Partial<CrmCompany>);
}

// Review

const reviewOpen = ref(false);

const route = useRoute();
const router = useRouter();

watch(
  () => route.query.review,
  (value) => {
    if (value !== COMPANY_REVIEW_QUERY.review) return;

    reviewOpen.value = true;
    // The address must not ask for it anymore, or it could not ask again.
    void router.replace({ query: { ...route.query, review: undefined } });
  },
  { immediate: true },
);

// Merging

const mergeDialog = reactive({
  open: false,
  companyIds: [] as string[],
  onMerged: undefined as (() => void) | undefined,
});

function openMerge(companyIds: string[], onMerged?: () => void) {
  Object.assign(mergeDialog, { open: true, companyIds, onMerged });
}

async function merge(keptId: string, mergedIds: string[], keptName: string) {
  // A failed merge keeps the dialog open, with what was chosen.
  if (!(await mergeCompanies(keptId, mergedIds, keptName))) return;

  mergeDialog.open = false;
  mergeDialog.onMerged?.();
}

function mergedCompanies(record: CrmViewRecord) {
  return (record.aliases ?? []) as { id: string; name: string }[];
}

// Records

function recordSubtitle(record: CrmViewRecord) {
  return [record.industry, record.location].filter(Boolean).join(' · ');
}

/** Other names of the company, so search finds it by them. */
function recordKeywords(record: CrmViewRecord) {
  return ((record.alsoKnownAs ?? []) as string[]).join(' ');
}

/** Placeholders stand for no actual company, so they are not missing a page. */
function emptyFieldLabel(record: CrmViewRecord, field: CrmViewField) {
  const lacksPage = field.key === 'linkedinUrl' && !record.linkedinUrn && !record.isPlaceholder;

  return lacksPage ? 'No LinkedIn page' : '';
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
    :record-keywords="recordKeywords"
    :empty-field-label="emptyFieldLabel"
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
    @reset-record-field="resetField"
  >
    <template #header-actions>
      <v-btn
        v-if="reviewCount"
        variant="tonal"
        color="warning"
        prepend-icon="mdi-domain-switch"
        class="text-none"
        title="Possible duplicates and doubtful LinkedIn links"
        @click="reviewOpen = true"
      >
        Review {{ reviewCount }}
      </v-btn>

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

        <v-chip
          v-if="record.isPlaceholder"
          size="x-small"
          variant="tonal"
          title="Not an actual company, so people under it are not necessarily colleagues"
          class="flex-shrink-0"
        >
          Placeholder
        </v-chip>
      </div>
    </template>

    <template #bulk-actions="{ records, clear }">
      <v-btn
        v-if="records.length > 1"
        variant="text"
        prepend-icon="mdi-merge"
        class="text-none"
        @click="
          openMerge(
            records.map((record) => String(record.id)),
            clear,
          )
        "
      >
        Merge
      </v-btn>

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
          <v-badge
            :model-value="missingInfo(record).length > 0"
            dot
            color="primary"
            offset-x="6"
            offset-y="6"
          >
            <v-btn
              v-bind="menuProps"
              icon="mdi-dots-horizontal"
              variant="text"
              size="small"
              :aria-label="
                missingInfo(record).length ? 'Company actions, basic info is missing' : 'Company actions'
              "
            />
          </v-badge>
        </template>

        <v-list density="compact">
          <CrmLinkedInMenuItems :links="linkedInLinks(record)" :missing="missingInfo(record)" />

          <v-divider class="my-1" />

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

          <v-list-item
            prepend-icon="mdi-merge"
            title="Merge with another company"
            @click="openMerge([String(record.id)])"
          />

          <v-list-item
            v-for="alias in mergedCompanies(record)"
            :key="alias.id"
            prepend-icon="mdi-call-split"
            :title="`Separate ${alias.name}`"
            :disabled="saving"
            @click="separateCompany(alias, String(record.name))"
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

  <CrmCompanyReviewDialog
    v-model:open="reviewOpen"
    :companies="companies"
    :duplicates="duplicates"
    :positions="positions"
    :saving="saving"
    @merge="openMerge($event)"
    @dismiss="dismissDuplicate"
    @resolve="resolvePosition"
  />

  <CrmCompanyMergeDialog
    v-model:open="mergeDialog.open"
    :companies="companies"
    :company-ids="mergeDialog.companyIds"
    :saving="saving"
    @merge="merge"
  />
</template>

<style scoped>
.company-subtitle {
  max-width: 280px;
}

.min-width-0 {
  min-width: 0;
}
</style>
