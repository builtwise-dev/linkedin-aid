<script setup lang="ts">
import CrmCompanySelect from '@/components/crm/CrmCompanySelect.vue';
import CrmLinkedInMenuItems from '@/entrypoints/crm/components/CrmLinkedInMenuItems.vue';
import CrmObjectViews from '@/entrypoints/crm/components/CrmObjectViews.vue';
import CrmFieldCell from '@/entrypoints/crm/components/views/CrmFieldCell.vue';
import { COMPANY_REVIEW_QUERY } from '@/composables/crm/useCrmCompaniesList';
import { useCrmPeopleList } from '@/composables/crm/useCrmPeopleList';
import { useCrmWorkspaceRoute } from '@/composables/crm/useCrmWorkspaceRoute';
import { useCrmObjectViewRoute } from '@/composables/crm/useCrmObjectViewRoute';
import {
  isEditedByHand,
  relatedRecords,
  type CrmViewField,
  type CrmViewRecord,
} from '@/composables/crm/crmViewQuery';
import { getPersonLinkedInLinks } from '@/helpers/crm-linkedin-links-helper';
import { getPersonMissingInfo } from '@/helpers/crm-missing-info-helper';
import type { CrmPerson } from '@/types/crm/data';

const {
  people,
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
  removingPerson,
  companyDialogOpen,
  selectedPerson,
  selectedCompanyId,
  roleTitle,
  relationshipIsCurrent,
  relationshipGroups,
  outdatedPrimary,
  canUnlink,
  availableCompanies,
  openCompanyDialog,
  addCompanyRelationship,
  removeCompanyRelationship,
  setPrimaryCompany,
  primaryCompanySelect,
  removePerson,
  removePeople,
  updateField,
  resetField,
} = useCrmPeopleList();

const { viewId, openView } = useCrmObjectViewRoute('people');

const { toWorkspaceRoute } = useCrmWorkspaceRoute();

function recordSubtitle(record: CrmViewRecord) {
  return String(record.currentTitle || record.headline || '');
}

/** View records keep the properties of the person they show. */
function linkedInLinks(record: CrmViewRecord) {
  return getPersonLinkedInLinks(record as Partial<CrmPerson>);
}

/** Basic info that opening the record in Sales Navigator would add. */
function missingInfo(record: CrmViewRecord) {
  if (!linkedInLinks(record).salesNavigator) return [];

  return getPersonMissingInfo(record as Partial<CrmPerson>);
}

async function removeSelected(records: Array<Record<string, unknown>>, clear: () => void) {
  const removed = await removePeople(records.map((record) => String(record.id)));
  if (removed) clear();
}

const PRIMARY_COMPANY_FIELD = 'company';

/** What a table cell shows and edits; the primary company gets a select per person. */
function cellProps(record: CrmViewRecord, field: CrmViewField, value: unknown) {
  const select =
    field.key === PRIMARY_COMPANY_FIELD ? primaryCompanySelect(String(record.id), field) : null;

  return select ?? { field, value };
}

function updateCell(record: CrmViewRecord, field: CrmViewField, value: unknown) {
  const personId = String(record.id);

  return field.key === PRIMARY_COMPANY_FIELD
    ? setPrimaryCompany(personId, String(value))
    : updateField(personId, field.key, value);
}

function openCompanies(recordId: unknown) {
  const person = people.value.find((item) => item.id === recordId);
  if (person) openCompanyDialog(person);
}
</script>

<template>
  <CrmObjectViews
    :object-id="objectId"
    :view-id="viewId"
    object-label="People"
    object-icon="mdi-account-multiple"
    :record-label="recordLabel"
    :record-subtitle="recordSubtitle"
    :fields="viewFields"
    :records="viewRecords"
    :default-layout="defaultLayout"
    :default-group-by="defaultGroupBy"
    :default-visible-fields="defaultVisibleFields"
    :loading="loading"
    :error="error?.message ?? ''"
    empty-message="Save a profile from LinkedIn to add it here."
    @retry="retry"
    @open-view="openView"
    @update-record-field="updateField"
  >
    <template #record-name="{ record, label, subtitle }">
      <div class="d-flex align-center ga-3">
        <v-avatar color="primary" variant="tonal" size="32">
          <v-img v-if="record.profileImageUrl" :src="String(record.profileImageUrl)" cover />

          <v-icon v-else icon="mdi-account-outline" size="small" />
        </v-avatar>

        <div class="min-width-0">
          <div class="font-weight-medium text-truncate">{{ label }}</div>

          <div
            v-if="subtitle"
            class="text-body-small text-medium-emphasis text-truncate person-subtitle"
          >
            {{ subtitle }}
          </div>
        </div>

        <v-tooltip
          v-if="record.outdatedPrimaryCompany"
          :text="`No longer works at the primary company, ${record.outdatedPrimaryCompany}`"
          location="top"
        >
          <template #activator="{ props: tooltipProps }">
            <v-icon
              v-bind="tooltipProps"
              icon="mdi-briefcase-remove-outline"
              color="warning"
              size="small"
              :aria-label="`No longer works at the primary company, ${record.outdatedPrimaryCompany}`"
            />
          </template>
        </v-tooltip>

        <v-tooltip
          v-if="record.companyToCheck"
          :text="`Check company: the link of ${record.companyToCheck} may be wrong`"
          location="top"
        >
          <template #activator="{ props: tooltipProps }">
            <v-btn
              v-bind="tooltipProps"
              :to="toWorkspaceRoute({ name: 'crm-companies', query: COMPANY_REVIEW_QUERY })"
              icon="mdi-link-variant-remove"
              color="warning"
              variant="text"
              size="x-small"
              :aria-label="`Check company: the link of ${record.companyToCheck} may be wrong`"
            />
          </template>
        </v-tooltip>
      </div>
    </template>

    <template #cell="{ record, field, value, formatted }">
      <CrmFieldCell
        v-bind="cellProps(record, field, value)"
        :formatted="formatted"
        :related="relatedRecords(record, field)"
        :edited-by-hand="isEditedByHand(record, field)"
        @update="updateCell(record, field, $event)"
        @reset="resetField(String(record.id), field.key)"
      />
    </template>

    <template #bulk-actions="{ records, clear }">
      <v-btn
        color="error"
        variant="text"
        prepend-icon="mdi-account-remove-outline"
        class="text-none"
        :loading="removingPerson"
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
                missingInfo(record).length ? 'Person actions, basic info is missing' : 'Person actions'
              "
            />
          </v-badge>
        </template>

        <v-list density="compact">
          <CrmLinkedInMenuItems :links="linkedInLinks(record)" :missing="missingInfo(record)" />

          <v-divider class="my-1" />

          <v-list-item
            prepend-icon="mdi-domain"
            title="Companies"
            @click="openCompanies(record.id)"
          />

          <v-divider class="my-1" />

          <v-list-item
            prepend-icon="mdi-account-remove-outline"
            title="Remove from CRM"
            base-color="error"
            :disabled="removingPerson"
            @click="removePerson(String(record.id))"
          />
        </v-list>
      </v-menu>
    </template>
  </CrmObjectViews>

  <v-dialog v-model="companyDialogOpen" max-width="560">
    <v-card v-if="selectedPerson" title="Companies">
      <v-card-subtitle>
        {{
          [selectedPerson.firstName, selectedPerson.lastName].filter(Boolean).join(' ') ||
          selectedPerson.publicIdentifier ||
          'Unnamed person'
        }}
      </v-card-subtitle>
      <v-card-text>
        <v-alert
          v-if="outdatedPrimary"
          type="warning"
          variant="tonal"
          density="compact"
          class="mb-4"
        >
          {{ outdatedPrimary.company.name }} is the primary company, but it is not a current one.
          Star another company to change it.
        </v-alert>

        <template v-if="relationshipGroups.length">
          <v-list
            v-for="group in relationshipGroups"
            :key="group.title"
            density="compact"
            class="py-0 mb-2"
          >
            <v-list-subheader>{{ group.title }}</v-list-subheader>

            <v-list-item
              v-for="relationship in group.relationships"
              :key="relationship.companyId"
              :title="relationship.company.name"
              :subtitle="relationship.roleTitle || undefined"
            >
              <template #prepend>
                <v-btn
                  :icon="relationship.isPrimary ? 'mdi-star' : 'mdi-star-outline'"
                  :color="relationship.isPrimary ? 'warning' : undefined"
                  :aria-pressed="relationship.isPrimary"
                  :aria-label="
                    relationship.isPrimary
                      ? `${relationship.company.name} is the primary company`
                      : `Set ${relationship.company.name} as primary company`
                  "
                  :title="relationship.isPrimary ? 'Primary company' : 'Set as primary company'"
                  variant="text"
                  size="small"
                  class="mr-2"
                  @click="setPrimaryCompany(selectedPerson.id, relationship.companyId)"
                />
              </template>

              <template v-if="canUnlink(relationship.companyId)" #append>
                <v-btn
                  icon="mdi-close"
                  variant="text"
                  size="small"
                  :aria-label="`Unlink ${relationship.company.name}`"
                  title="Unlink company"
                  @click="removeCompanyRelationship(relationship.companyId)"
                />
              </template>
            </v-list-item>
          </v-list>
        </template>

        <div v-else class="text-medium-emphasis mb-4">No companies linked yet.</div>

        <v-divider class="mb-4" />

        <CrmCompanySelect
          v-model="selectedCompanyId"
          :companies="availableCompanies"
          label="Add company"
          variant="outlined"
          density="comfortable"
          hide-details
          class="mb-3"
        />

        <v-text-field
          v-model="roleTitle"
          label="Role or relationship"
          variant="outlined"
          density="comfortable"
          hide-details
          class="mb-2"
        />
        <v-switch
          v-model="relationshipIsCurrent"
          label="Current company"
          color="primary"
          hide-details
        />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="companyDialogOpen = false">Close</v-btn>
        <v-btn color="primary" :disabled="!selectedCompanyId" @click="addCompanyRelationship">
          Link company
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.person-subtitle {
  max-width: 280px;
}

.min-width-0 {
  min-width: 0;
}
</style>
