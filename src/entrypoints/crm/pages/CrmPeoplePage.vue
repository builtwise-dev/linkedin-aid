<script setup lang="ts">
import CrmObjectViews from '@/entrypoints/crm/components/CrmObjectViews.vue';
import { useCrmPeopleList } from '@/composables/crm/useCrmPeopleList';

const {
  people,
  objectId,
  objectFields,
  viewRecords,
  loading,
  error,
  refetch,
  removingPerson,
  lifecycleOptions,
  connectionOptions,
  outreachOptions,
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
  setLifecycle,
  setConnection,
  setOutreach,
} = useCrmPeopleList();

const statusFields: Record<
  string,
  {
    label: string;
    options: { title: string; value: string }[];
    update: (personId: string, value: string) => unknown;
  }
> = {
  lifecycleStage: { label: 'Lifecycle stage', options: lifecycleOptions, update: setLifecycle },
  connectionStatus: { label: 'LinkedIn status', options: connectionOptions, update: setConnection },
  outreachStatus: { label: 'Outreach status', options: outreachOptions, update: setOutreach },
};

function updateRecordField(recordId: string, fieldKey: string, value: string) {
  statusFields[fieldKey]?.update(recordId, value);
}

function openCompanies(recordId: unknown) {
  const person = people.value.find((item) => item.id === recordId);
  if (person) openCompanyDialog(person);
}
</script>

<template>
  <CrmObjectViews
    :object-id="objectId"
    object-label="People"
    object-icon="mdi-account-multiple"
    :fields="objectFields"
    :records="viewRecords"
    :default-visible-fields="[
      'currentCompanyName',
      'lifecycleStage',
      'connectionStatus',
      'outreachStatus',
      'updatedAt',
    ]"
    :loading="loading"
    :error="error?.message ?? ''"
    empty-message="Save a profile from LinkedIn to add it here."
    @retry="refetch()"
    @update-record-field="updateRecordField"
  >
    <template #record-name="{ record, name }">
      <div class="d-flex align-center ga-3">
        <v-avatar color="primary" variant="tonal" size="32">
          <v-img v-if="record.profileImageUrl" :src="String(record.profileImageUrl)" cover />

          <v-icon v-else icon="mdi-account-outline" size="small" />
        </v-avatar>

        <div class="min-width-0">
          <div class="font-weight-medium text-truncate">{{ name }}</div>

          <div
            v-if="record.currentTitle || record.headline"
            class="text-caption text-medium-emphasis text-truncate person-subtitle"
          >
            {{ record.currentTitle || record.headline }}
          </div>
        </div>
      </div>
    </template>

    <template #cell="{ record, field, value, formatted }">
      <v-select
        v-if="statusFields[field.key]"
        :model-value="value"
        :items="statusFields[field.key].options"
        :aria-label="statusFields[field.key].label"
        density="compact"
        variant="plain"
        hide-details
        class="status-cell"
        @update:model-value="statusFields[field.key].update(String(record.id), String($event))"
      />

      <span v-else class="cell-text">{{ formatted }}</span>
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

    <template #board-card="{ record, name }">
      <div class="font-weight-medium">{{ name }}</div>

      <div class="text-caption text-medium-emphasis">
        {{ record.currentTitle || record.headline || record.currentCompanyName || 'No details' }}
      </div>
    </template>
  </CrmObjectViews>

  <v-dialog v-model="companyDialogOpen" max-width="560">
    <v-card v-if="selectedPerson" title="Company relationships">
      <v-card-subtitle>
        {{
          [selectedPerson.firstName, selectedPerson.lastName].filter(Boolean).join(' ') ||
          selectedPerson.linkedinUrn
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
.status-cell {
  min-width: 150px;
}

.person-subtitle {
  max-width: 280px;
}

.min-width-0 {
  min-width: 0;
}

.cell-text {
  display: inline-block;
  max-width: 280px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
}
</style>
