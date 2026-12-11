<script setup lang="ts">
import { formatCrmDate } from '@/composables/crm/formatCrmDate';
import { useCrmPeopleList } from '@/composables/crm/useCrmPeopleList';

const {
  people,
  loading,
  error,
  refetch,
  rows,
  virtualizer,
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
</script>

<template>
  <v-card title="People" class="mb-4">
    <v-alert v-if="error" type="error" variant="tonal" class="ma-4">
      Could not load people: {{ error.message }}
      <v-btn size="small" variant="text" @click="refetch()">Retry</v-btn>
    </v-alert>
    <v-skeleton-loader
      v-else-if="loading"
      type="list-item-two-line, list-item-two-line, list-item-two-line"
    />
    <v-list
      v-else-if="people.length"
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
          v-for="person in rows[virtualRow.index] ? [rows[virtualRow.index].original] : []"
          :key="person.id"
        >
          <template #prepend>
            <v-avatar color="primary" variant="tonal" class="mr-3">
              <v-img v-if="person.profileImageUrl" :src="person.profileImageUrl" cover />
              <v-icon v-else icon="mdi-account-outline" />
            </v-avatar>
          </template>
          <v-list-item-title>
            {{
              [person.firstName, person.lastName].filter(Boolean).join(' ') || person.linkedinUrn
            }}
          </v-list-item-title>
          <v-list-item-subtitle>
            {{ person.currentTitle || person.headline || 'No title' }} ·
            {{
              person.companyRelationships.find((relationship) => relationship.isPrimary)?.company
                .name ||
              person.companyRelationships
                .map((relationship) => relationship.company.name)
                .join(', ') ||
              person.currentCompanyName ||
              'No company linked'
            }}
          </v-list-item-subtitle>
          <template #append>
            <div class="d-flex align-center ga-3">
              <div class="person-status-grid">
                <v-select
                  :model-value="person.lifecycleStage"
                  :items="lifecycleOptions"
                  label="Lifecycle"
                  density="compact"
                  variant="outlined"
                  hide-details
                  @update:model-value="setLifecycle(person.id, $event)"
                />
                <v-select
                  :model-value="person.connectionStatus"
                  :items="connectionOptions"
                  label="LinkedIn"
                  density="compact"
                  variant="outlined"
                  hide-details
                  @update:model-value="setConnection(person.id, $event)"
                />
                <v-select
                  :model-value="person.outreachStatus"
                  :items="outreachOptions"
                  label="Outreach"
                  density="compact"
                  variant="outlined"
                  hide-details
                  @update:model-value="setOutreach(person.id, $event)"
                />
              </div>
              <v-btn
                size="small"
                variant="outlined"
                prepend-icon="mdi-domain"
                @click="openCompanyDialog(person)"
              >
                Companies ({{ person.companyRelationships.length }})
              </v-btn>
              <div class="text-caption text-medium-emphasis">
                {{ formatCrmDate(person.updatedAt) }}
              </div>
              <v-btn
                size="small"
                variant="text"
                color="error"
                :loading="removingPerson"
                aria-label="Remove person from CRM"
                @click="removePerson(person.id)"
              >
                Remove
              </v-btn>
            </div>
          </template>
        </v-list-item>
      </div>
    </v-list>
    <v-card-text v-else-if="!loading" class="text-medium-emphasis">
      No people yet. Save a profile from LinkedIn to add it here.
    </v-card-text>
  </v-card>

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

.person-status-grid {
  display: grid;
  grid-template-columns: repeat(3, 140px);
  gap: 8px;
}

@media (max-width: 1100px) {
  .person-status-grid {
    grid-template-columns: 1fr;
  }
}
</style>
