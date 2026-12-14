<script setup lang="ts">
import CrmObjectViews from '@/entrypoints/crm/components/CrmObjectViews.vue';
import { useCrmPeopleList } from '@/composables/crm/useCrmPeopleList';

const {
  people,
  workspaceId,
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

function updateRecordField(recordId: string, fieldKey: string, value: string) {
  if (fieldKey === 'lifecycleStage') setLifecycle(recordId, value);
}
</script>

<template>
  <CrmObjectViews
    :workspace-id="workspaceId ?? ''"
    :object-id="objectId"
    object-label="People"
    object-icon="mdi-account-multiple"
    :fields="objectFields"
    :records="viewRecords"
    :default-visible-fields="['headline', 'currentTitle', 'currentCompanyName', 'lifecycleStage']"
    :board-field-keys="['lifecycleStage']"
    :loading="loading"
    :error="error?.message ?? ''"
    empty-message="No people yet. Save a profile from LinkedIn to add it here."
    @retry="refetch()"
    @update-record-field="updateRecordField"
  >
    <template #record-name="{ record, name }">
      <div class="d-flex align-center ga-2">
        <v-avatar color="primary" variant="tonal" size="32">
          <v-img v-if="record.profileImageUrl" :src="String(record.profileImageUrl)" cover />
          <v-icon v-else icon="mdi-account-outline" size="small" />
        </v-avatar>
        <span>{{ name }}</span>
      </div>
    </template>
    <template #actions="{ record }">
      <div class="d-flex align-center ga-1">
        <v-select
          :model-value="record.lifecycleStage"
          :items="lifecycleOptions"
          aria-label="Lifecycle stage"
          density="compact"
          variant="outlined"
          hide-details
          class="status-cell"
          @update:model-value="setLifecycle(String(record.id), $event)"
        />
        <v-select
          :model-value="record.connectionStatus"
          :items="connectionOptions"
          aria-label="LinkedIn status"
          density="compact"
          variant="outlined"
          hide-details
          class="status-cell"
          @update:model-value="setConnection(String(record.id), $event)"
        />
        <v-select
          :model-value="record.outreachStatus"
          :items="outreachOptions"
          aria-label="Outreach status"
          density="compact"
          variant="outlined"
          hide-details
          class="status-cell"
          @update:model-value="setOutreach(String(record.id), $event)"
        />
        <v-btn
          size="small"
          variant="outlined"
          icon="mdi-domain"
          aria-label="Edit company relationships"
          @click="openCompanyDialog(people.find((person) => person.id === record.id)!)"
        />
        <v-btn
          size="small"
          variant="text"
          color="error"
          :loading="removingPerson"
          aria-label="Remove person from CRM"
          @click="removePerson(String(record.id))"
        >
          Remove
        </v-btn>
      </div>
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
</style>
