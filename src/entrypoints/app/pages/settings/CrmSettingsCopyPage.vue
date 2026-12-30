<script lang="ts" setup>
import { ref, watch } from 'vue';
import { useFlagSelection } from '@/composables/useFlagSelection';
import { useDataStore } from '@/store/data-store';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import { storageService } from '@/services/storage-service';
import {
  DEFAULT_COPY_LEAD_ACTIONS,
  DEFAULT_COPY_LEAD_MODAL_VISIBILITY,
  type BulkCopyPrimaryAction,
} from '@/types/storage/copy-lead-settings';

const { copyLeadSettings, bulkCopyLeadSettings } = useDataStore();

// Copy Settings Local State
const localCopySettings = ref({
  actions: { ...DEFAULT_COPY_LEAD_ACTIONS },
  modalVisibility: { ...DEFAULT_COPY_LEAD_MODAL_VISIBILITY },
  leadFields: {
    fullName: true,
    headline: true,
    location: true,
    summary: true,
    recentActivity: true,
    mutualConnections: true,
    position: {
      title: true,
      companyName: true,
      industry: true,
      location: true,
      startedOn: true,
      description: true,
    },
  },
  companyFields: {
    name: true,
    description: true,
    industry: true,
    location: true,
    revenueRange: true,
    specialties: true,
    type: true,
    yearFounded: true,
    employeeCount: true,
  },
  prefix: '',
  viewMode: 'text',
  wrapText: false,
  insightFilters: [] as string[],
});

const localBulkCopySettings = ref({
  leadFields: {
    fullName: true,
    location: true,
    summary: true,
    recentActivity: true,
    mutualConnections: true,
    heroCard: true,
    position: {
      title: true,
      companyName: true,
      industry: true,
      location: true,
      startedOn: true,
      description: true,
    },
  },
  primaryAction: 'configure' as BulkCopyPrimaryAction,
  prefix: '',
  viewMode: 'text',
  wrapText: false,
});

const primaryActionOptions = [
  { title: 'Configure', subtitle: 'Pick fields and review the preview before copying', value: 'configure' },
  { title: 'Instant copy', subtitle: 'Copy right away using the preferences below', value: 'instant' },
];

const insightSelectionOptions = [
  { title: 'Posts', value: 'posts' },
  { title: 'Reshared posts', value: 'posts_reshared' },
  { title: 'Comments', value: 'comments' },
];

const viewOptions = [
  { title: 'Text', value: 'text' },
  { title: 'JSON', value: 'json' },
];

const profileDestinationOptions = [
  { title: 'LinkedIn profile', value: 'linkedin' },
  { title: 'Sales Navigator profile', value: 'sales-navigator' },
];

// Checkbox groups: each lists the flags it toggles, in display order

const modalVisibilityOptions = [
  { title: 'Lead Basic Info', value: 'leadBasicInfo' },
  { title: 'Current Position Fields', value: 'currentPositionFields' },
  {
    title: 'Company Fields',
    value: 'companiesFields',
    hint: 'Hides the company step if all companies are already loaded',
  },
  { title: 'Skills', value: 'skills' },
] as const;

const copyActionOptions = [
  { title: 'Open LinkedIn profile page', value: 'openLinkedInProfile' },
] as const;

const leadInfoOptions = [
  { title: 'Full Name', value: 'fullName' },
  { title: 'Headline', value: 'headline' },
  { title: 'Location', value: 'location' },
  { title: 'Summary', value: 'summary' },
  { title: 'Recent Activity', value: 'recentActivity' },
  { title: 'Mutual Connections', value: 'mutualConnections' },
] as const;

const bulkLeadInfoOptions = [
  { title: 'Full Name', value: 'fullName' },
  { title: 'Location', value: 'location' },
  { title: 'Summary', value: 'summary' },
  { title: 'Recent Activity', value: 'recentActivity' },
  { title: 'Mutual Connections', value: 'mutualConnections' },
  { title: 'Company Highlight', value: 'heroCard' },
] as const;

const positionInfoOptions = [
  { title: 'Title', value: 'title' },
  { title: 'Company Name', value: 'companyName' },
  { title: 'Industry', value: 'industry' },
  { title: 'Location', value: 'location' },
  { title: 'Started On', value: 'startedOn' },
  { title: 'Description', value: 'description' },
] as const;

const companyInfoOptions = [
  { title: 'Name', value: 'name' },
  { title: 'Description', value: 'description' },
  { title: 'Industry', value: 'industry' },
  { title: 'Location', value: 'location' },
  { title: 'Revenue', value: 'revenueRange' },
  { title: 'Specialties', value: 'specialties' },
  { title: 'Type', value: 'type' },
  { title: 'Founded', value: 'yearFounded' },
  { title: 'Headcount', value: 'employeeCount' },
] as const;

const valuesOf = <V extends string>(options: readonly { value: V }[]) =>
  options.map((option) => option.value);

const modalVisibility = useFlagSelection(
  () => localCopySettings.value.modalVisibility,
  valuesOf(modalVisibilityOptions),
);

const copyActions = useFlagSelection(
  () => localCopySettings.value.actions,
  valuesOf(copyActionOptions),
);

const singleLeadInfo = useFlagSelection(
  () => localCopySettings.value.leadFields,
  valuesOf(leadInfoOptions),
);

const singlePositionInfo = useFlagSelection(
  () => localCopySettings.value.leadFields.position,
  valuesOf(positionInfoOptions),
);

const singleCompanyInfo = useFlagSelection(
  () => localCopySettings.value.companyFields,
  valuesOf(companyInfoOptions),
);

const bulkLeadInfo = useFlagSelection(
  () => localBulkCopySettings.value.leadFields,
  valuesOf(bulkLeadInfoOptions),
);

const bulkPositionInfo = useFlagSelection(
  () => localBulkCopySettings.value.leadFields.position,
  valuesOf(positionInfoOptions),
);

// Initialize local state from store
watch(() => copyLeadSettings.value, (val) => {
  if (val) {
    if (val.leadFields) localCopySettings.value.leadFields = JSON.parse(JSON.stringify(val.leadFields));
    if (val.companyFields) localCopySettings.value.companyFields = JSON.parse(JSON.stringify(val.companyFields));
    localCopySettings.value.actions = { ...DEFAULT_COPY_LEAD_ACTIONS, ...val.actions };
    localCopySettings.value.modalVisibility = { ...DEFAULT_COPY_LEAD_MODAL_VISIBILITY, ...val.modalVisibility };
    if (val.prefix !== undefined) localCopySettings.value.prefix = val.prefix;
    if (val.viewMode !== undefined) localCopySettings.value.viewMode = val.viewMode;
    if (val.wrapText !== undefined) localCopySettings.value.wrapText = val.wrapText;
    if (val.insightFilters) localCopySettings.value.insightFilters = JSON.parse(JSON.stringify(val.insightFilters));
  }
}, { immediate: true, deep: true });

watch(() => bulkCopyLeadSettings.value, (val) => {
  if (!val) return;

  // Merge so preferences missing from storage keep their default
  const merged = { ...localBulkCopySettings.value, ...JSON.parse(JSON.stringify(val)) };
  if (JSON.stringify(merged) !== JSON.stringify(localBulkCopySettings.value)) {
    localBulkCopySettings.value = merged;
  }
}, { immediate: true, deep: true });

// Auto-save changes
watch(localCopySettings, async (newValue) => {
  await storageService.setLocal({
    copyLeadSettings: {
      ...copyLeadSettings.value,
      ...newValue,
    }
  });
}, { deep: true });

watch(localBulkCopySettings, async (newValue) => {
  await storageService.setLocal({ bulkCopyLeadSettings: newValue });
}, { deep: true });
</script>

<template>
  <div>
    <CrmPageHeading
      eyebrow="TOOLS"
      title="Copy"
      description="Choose what is copied from leads and companies, and how it looks."
    />

    <v-card title="Copy Modal Sections Visibility" class="mb-4">
      <v-card-text class="pt-2">
        <v-checkbox-group
          v-model="modalVisibility"
          color="#0073b1"
          density="comfortable"
          hide-details
          class="checkbox-columns"
        >
          <v-checkbox
            v-for="option in modalVisibilityOptions"
            :key="option.value"
            :value="option.value"
            :label="option.title"
            :hint="'hint' in option ? option.hint : undefined"
            :persistent-hint="'hint' in option"
            :hide-details="!('hint' in option)"
          />
        </v-checkbox-group>
      </v-card-text>
    </v-card>

    <v-card title="Actions after copying a lead" class="mb-4">
      <v-card-text class="pt-2">
        <v-checkbox-group v-model="copyActions" color="#0073b1" density="comfortable" hide-details>
          <v-checkbox
            v-for="option in copyActionOptions"
            :key="option.value"
            :value="option.value"
            :label="option.title"
            hide-details
          />
        </v-checkbox-group>

        <v-radio-group
          v-if="localCopySettings.actions.openLinkedInProfile"
          v-model="localCopySettings.actions.openProfileDestination"
          hide-details
          density="comfortable"
          color="#0073b1"
          class="profile-destination-options"
        >
          <v-radio
            v-for="option in profileDestinationOptions"
            :key="option.value"
            :label="option.title"
            :value="option.value"
          />
        </v-radio-group>
      </v-card-text>
    </v-card>

    <v-card title="Single Lead Copy Fields" class="mb-4">
      <v-card-text class="pt-2">
        <v-row>
          <v-col cols="12" sm="6">
            <v-checkbox-group
              v-model="singleLeadInfo"
              color="#0073b1"
              density="comfortable"
              hide-details
              label="Lead Info"
            >
              <v-checkbox
                v-for="option in leadInfoOptions"
                :key="option.value"
                :value="option.value"
                :label="option.title"
                hide-details
              />
            </v-checkbox-group>
          </v-col>

          <v-col cols="12" sm="6">
            <v-checkbox-group
              v-model="singlePositionInfo"
              color="#0073b1"
              density="comfortable"
              hide-details
              label="Position Info"
            >
              <v-checkbox
                v-for="option in positionInfoOptions"
                :key="option.value"
                :value="option.value"
                :label="option.title"
                hide-details
              />
            </v-checkbox-group>
          </v-col>
        </v-row>

        <v-divider class="my-4"></v-divider>

        <v-checkbox-group
          v-model="singleCompanyInfo"
          color="#0073b1"
          density="comfortable"
          hide-details
          class="checkbox-columns"
          label="Company Info"
        >
          <v-checkbox
            v-for="option in companyInfoOptions"
            :key="option.value"
            :value="option.value"
            :label="option.title"
            hide-details
          />
        </v-checkbox-group>

        <v-divider class="my-4"></v-divider>

        <v-select
          v-model="localCopySettings.insightFilters"
          :items="insightSelectionOptions"
          label="Default Insight Filters"
          multiple
          chips
          closable-chips
          density="comfortable"
          variant="outlined"
          hide-details
        />
      </v-card-text>
    </v-card>

    <v-card title="Bulk Copy Fields" class="mb-4">
      <v-card-text class="pt-2">
        <v-row>
          <v-col cols="12" sm="6">
            <v-checkbox-group
              v-model="bulkLeadInfo"
              color="#0073b1"
              density="comfortable"
              hide-details
              label="Lead Info"
            >
              <v-checkbox
                v-for="option in bulkLeadInfoOptions"
                :key="option.value"
                :value="option.value"
                :label="option.title"
                hide-details
              />
            </v-checkbox-group>
          </v-col>

          <v-col cols="12" sm="6">
            <v-checkbox-group
              v-model="bulkPositionInfo"
              color="#0073b1"
              density="comfortable"
              hide-details
              label="Position Info"
            >
              <v-checkbox
                v-for="option in positionInfoOptions"
                :key="option.value"
                :value="option.value"
                :label="option.title"
                hide-details
              />
            </v-checkbox-group>
          </v-col>
        </v-row>
      </v-card-text>
    </v-card>

    <v-card title="Single Copy Preferences" class="mb-4">
      <v-card-text class="pt-2">
        <v-textarea
          v-model="localCopySettings.prefix"
          label="Default Prefix"
          placeholder="Text to prepend to all copies..."
          variant="outlined"
          rows="2"
          auto-grow
          density="comfortable"
          class="mt-2"
        ></v-textarea>

        <v-row>
          <v-col cols="12" sm="8">
            <v-label id="single-view-mode-label" class="d-flex mb-2">View mode</v-label>

            <v-btn-toggle
              v-model="localCopySettings.viewMode"
              role="group"
              aria-labelledby="single-view-mode-label"
              mandatory
              divided
              variant="outlined"
              color="#0073b1"
              density="comfortable"
            >
              <v-btn v-for="opt in viewOptions" :key="opt.value" :value="opt.value" size="small">
                {{ opt.title }}
              </v-btn>
            </v-btn-toggle>
          </v-col>
          <v-col cols="12" sm="4">
            <v-checkbox v-model="localCopySettings.wrapText" label="Wrap Text" density="comfortable" hide-details color="#0073b1" />
          </v-col>
        </v-row>
      </v-card-text>
    </v-card>

    <v-card title="Bulk Copy Preferences">
      <v-card-text class="pt-2">
        <v-radio-group
          v-model="localBulkCopySettings.primaryAction"
          label="Primary action"
          density="comfortable"
          color="#0073b1"
        >
          <v-radio
            v-for="opt in primaryActionOptions"
            :key="opt.value"
            :value="opt.value"
            :label="opt.title"
            :description="opt.subtitle"
          />
        </v-radio-group>

        <v-textarea
          v-model="localBulkCopySettings.prefix"
          label="Default Prefix"
          placeholder="Text to prepend to all bulk copies..."
          variant="outlined"
          rows="2"
          auto-grow
          density="comfortable"
        ></v-textarea>

        <v-row>
          <v-col cols="12" sm="8">
            <v-label id="bulk-view-mode-label" class="d-flex mb-2">View mode</v-label>

            <v-btn-toggle
              v-model="localBulkCopySettings.viewMode"
              role="group"
              aria-labelledby="bulk-view-mode-label"
              mandatory
              divided
              variant="outlined"
              color="#0073b1"
              density="comfortable"
            >
              <v-btn v-for="opt in viewOptions" :key="opt.value" :value="opt.value">
                {{ opt.title }}
              </v-btn>
            </v-btn-toggle>
          </v-col>
          <v-col cols="12" sm="4">
            <v-checkbox v-model="localBulkCopySettings.wrapText" label="Wrap Text" density="comfortable" hide-details color="#0073b1" />
          </v-col>
        </v-row>
      </v-card-text>
    </v-card>
  </div>
</template>

<style scoped>
/* Two columns filled top to bottom, like the original side-by-side lists; one column on xs. */
.checkbox-columns :deep(.v-selection-control-group) {
  display: block;
  columns: 2;
  column-gap: 24px;
}

.checkbox-columns :deep(.v-checkbox) {
  break-inside: avoid;
}

@media (max-width: 599.98px) {
  .checkbox-columns :deep(.v-selection-control-group) {
    columns: 1;
  }
}

.profile-destination-options {
  margin-left: 2rem;
}
</style>
