<script setup lang="ts">
import CrmObjectViews from '@/entrypoints/crm/components/CrmObjectViews.vue';
import { useCrmPeopleList } from '@/composables/crm/useCrmPeopleList';
import { useCrmObjectViewRoute } from '@/composables/crm/useCrmObjectViewRoute';
import type { CrmViewRecord } from '@/composables/crm/crmViewQuery';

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
  availableCompanies,
  openCompanyDialog,
  addCompanyRelationship,
  removeCompanyRelationship,
  setPrimaryCompany,
  removePerson,
  removePeople,
  updateField,
} = useCrmPeopleList();

const { viewId, openView } = useCrmObjectViewRoute('people');

function recordSubtitle(record: CrmViewRecord) {
  return String(record.currentTitle || record.headline || '');
}

async function removeSelected(records: Array<Record<string, unknown>>, clear: () => void) {
  const removed = await removePeople(records.map((record) => String(record.id)));
  if (removed) clear();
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
      </div>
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
          <v-btn
            v-bind="menuProps"
            icon="mdi-dots-horizontal"
            variant="text"
            size="small"
            aria-label="Person actions"
          />
        </template>

        <v-list density="compact">
          <v-list-item
            prepend-icon="mdi-domain"
            title="Company relationships"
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
    <v-card v-if="selectedPerson" title="Company relationships">
      <v-card-subtitle>
        {{
          [selectedPerson.firstName, selectedPerson.lastName].filter(Boolean).join(' ') ||
          selectedPerson.publicIdentifier ||
          'Unnamed person'
        }}
      </v-card-subtitle>
      <v-card-text>
        <div v-if="selectedPerson.companyRelationships.length" class="d-flex flex-wrap ga-2 mb-5">
          <div
            v-for="relationship in selectedPerson.companyRelationships"
            :key="relationship.companyId"
            class="d-flex align-center"
          >
            <v-chip closable @click:close="removeCompanyRelationship(relationship.companyId)">
              <v-icon
                v-if="relationship.isPrimary"
                icon="mdi-star"
                size="small"
                class="mr-1"
                color="amber-darken-2"
              />
              {{ relationship.company.name }}
              <template v-if="relationship.roleTitle">· {{ relationship.roleTitle }}</template>
              <v-icon
                v-if="relationship.isCurrent"
                icon="mdi-check-circle"
                size="small"
                class="ml-1"
              />
            </v-chip>
            <v-btn
              v-if="!relationship.isPrimary"
              icon="mdi-star-outline"
              variant="text"
              size="x-small"
              aria-label="Set as primary company"
              title="Set as primary company"
              @click="setPrimaryCompany(relationship.companyId)"
            />
          </div>
        </div>
        <div v-else class="text-medium-emphasis mb-4">No company relationships linked yet.</div>
        <v-select
          v-model="selectedCompanyId"
          :items="availableCompanies"
          item-title="name"
          item-value="id"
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
          label="Current company relationship"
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
