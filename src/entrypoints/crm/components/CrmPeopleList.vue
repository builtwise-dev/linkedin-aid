<script setup lang="ts">
import { ref } from 'vue';
import { formatCrmDate } from '@/composables/crm/formatCrmDate';
import { useCrmPeopleList } from '@/composables/crm/useCrmPeopleList';

const {
  people,
  savedViews,
  selectedViewId,
  selectedView,
  favoriteIds,
  filterField,
  filterValue,
  sortDirection,
  viewLayout,
  visibleFields,
  viewFields,
  filteredPeople,
  saveCurrentView,
  removeSavedView,
  toggleFavorite,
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

const draggedPersonId = ref('');
function movePersonToStage(stage: string) {
  if (!draggedPersonId.value) return;
  setLifecycle(draggedPersonId.value, stage);
  draggedPersonId.value = '';
}

function getPersonField(person: (typeof people.value)[number], field: string) {
  if (field === 'currentCompanyName') {
    return (
      person.companyRelationships.find((relationship) => relationship.isPrimary)?.company.name ||
      person.companyRelationships.map((relationship) => relationship.company.name).join(', ') ||
      person.currentCompanyName ||
      '—'
    );
  }
  return String(person[field as keyof typeof person] ?? '—');
}
</script>

<template>
  <v-card title="People" class="mb-4">
    <v-card-text class="d-flex flex-wrap align-center ga-3 pb-2">
      <v-select
        v-model="selectedViewId"
        :items="[
          { title: 'Default view', value: 'default' },
          ...savedViews.map((view) => ({
            title: `${favoriteIds.includes(view.id) ? '★ ' : ''}${view.name}`,
            value: view.id,
          })),
        ]"
        label="View"
        density="compact"
        variant="outlined"
        hide-details
        class="view-select"
      />
      <v-select
        v-model="filterField"
        :items="[
          { title: 'No filter', value: '' },
          { title: 'Name', value: 'name' },
          ...viewFields,
        ]"
        label="Filter by"
        density="compact"
        variant="outlined"
        hide-details
        class="view-filter"
      />
      <v-text-field
        v-model="filterValue"
        label="Contains"
        density="compact"
        variant="outlined"
        hide-details
        :disabled="!filterField"
        class="view-filter"
      />
      <v-select
        v-model="sortDirection"
        :items="[
          { title: 'Recently updated', value: 'newest' },
          { title: 'Least recently updated', value: 'oldest' },
        ]"
        label="Sort"
        density="compact"
        variant="outlined"
        hide-details
        class="view-filter"
      />
      <v-btn-toggle v-model="viewLayout" mandatory divided density="comfortable" color="primary">
        <v-btn value="table" icon="mdi-table" aria-label="Table view" />
        <v-btn value="board" icon="mdi-view-kanban" aria-label="Board view" />
      </v-btn-toggle>
      <v-menu>
        <template #activator="{ props: menuProps }">
          <v-btn v-bind="menuProps" variant="outlined" prepend-icon="mdi-view-column">Fields</v-btn>
        </template>
        <v-list density="compact">
          <v-list-item v-for="field in viewFields" :key="field.value" :title="field.title">
            <template #prepend>
              <v-checkbox-btn v-model="visibleFields" :value="field.value" />
            </template>
          </v-list-item>
        </v-list>
      </v-menu>
      <v-btn
        v-if="selectedView"
        :icon="favoriteIds.includes(selectedView.id) ? 'mdi-star' : 'mdi-star-outline'"
        variant="text"
        :color="favoriteIds.includes(selectedView.id) ? 'amber-darken-2' : undefined"
        aria-label="Toggle favorite view"
        @click="toggleFavorite"
      />
      <v-btn variant="tonal" prepend-icon="mdi-content-save" @click="saveCurrentView()">
        {{ selectedView ? 'Save view' : 'Save as view' }}
      </v-btn>
      <v-btn
        v-if="selectedView"
        icon="mdi-delete-outline"
        variant="text"
        color="error"
        aria-label="Delete saved view"
        @click="removeSavedView"
      />
    </v-card-text>
    <v-alert v-if="error" type="error" variant="tonal" class="ma-4">
      Could not load people: {{ error.message }}
      <v-btn size="small" variant="text" @click="refetch()">Retry</v-btn>
    </v-alert>
    <v-skeleton-loader
      v-else-if="loading"
      type="list-item-two-line, list-item-two-line, list-item-two-line"
    />
    <v-table
      v-if="!error && !loading && viewLayout === 'table' && filteredPeople.length"
      density="comfortable"
      class="people-table"
    >
      <thead>
        <tr>
          <th>Name</th>
          <th
            v-for="field in viewFields.filter((item) => visibleFields.includes(item.value))"
            :key="field.value"
          >
            {{ field.title }}
          </th>
          <th>Lifecycle</th>
          <th>LinkedIn</th>
          <th>Outreach</th>
          <th>Updated</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="person in filteredPeople" :key="person.id">
          <td>
            <div class="d-flex align-center ga-2">
              <v-avatar color="primary" variant="tonal" size="32">
                <v-img v-if="person.profileImageUrl" :src="person.profileImageUrl" cover />
                <v-icon v-else icon="mdi-account-outline" size="small" />
              </v-avatar>
              <span>
                {{
                  [person.firstName, person.lastName].filter(Boolean).join(' ') ||
                  person.linkedinUrn
                }}
              </span>
            </div>
          </td>
          <td
            v-for="field in viewFields.filter((item) => visibleFields.includes(item.value))"
            :key="field.value"
          >
            {{ getPersonField(person, field.value) }}
          </td>
          <td>
            <v-select
              :model-value="person.lifecycleStage"
              :items="lifecycleOptions"
              label="Lifecycle"
              density="compact"
              variant="outlined"
              hide-details
              class="status-cell"
              @update:model-value="setLifecycle(person.id, $event)"
            />
          </td>
          <td>
            <v-select
              :model-value="person.connectionStatus"
              :items="connectionOptions"
              label="LinkedIn"
              density="compact"
              variant="outlined"
              hide-details
              class="status-cell"
              @update:model-value="setConnection(person.id, $event)"
            />
          </td>
          <td>
            <v-select
              :model-value="person.outreachStatus"
              :items="outreachOptions"
              label="Outreach"
              density="compact"
              variant="outlined"
              hide-details
              class="status-cell"
              @update:model-value="setOutreach(person.id, $event)"
            />
          </td>
          <td class="text-caption text-medium-emphasis">{{ formatCrmDate(person.updatedAt) }}</td>
          <td>
            <div class="d-flex align-center ga-1">
              <v-btn
                size="small"
                variant="outlined"
                icon="mdi-domain"
                :aria-label="`Edit companies for ${person.firstName || 'person'}`"
                @click="openCompanyDialog(person)"
              />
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
          </td>
        </tr>
      </tbody>
    </v-table>
    <v-row v-else-if="!error && !loading && filteredPeople.length" class="ma-2">
      <v-col v-for="stage in lifecycleOptions" :key="stage.value" cols="12" md="4">
        <v-card
          rounded="lg"
          variant="tonal"
          class="board-lane"
          @dragover.prevent
          @drop.prevent="movePersonToStage(stage.value)"
        >
          <v-card-title class="text-subtitle-1">
            {{ stage.title }}
            <v-chip size="small" class="ml-2">
              {{ filteredPeople.filter((person) => person.lifecycleStage === stage.value).length }}
            </v-chip>
          </v-card-title>
          <v-card-text class="d-flex flex-column ga-2">
            <v-card
              v-for="person in filteredPeople.filter((item) => item.lifecycleStage === stage.value)"
              :key="person.id"
              draggable="true"
              variant="flat"
              border
              @dragstart="draggedPersonId = person.id"
            >
              <v-card-text class="py-3">
                <div class="font-weight-medium">
                  {{
                    [person.firstName, person.lastName].filter(Boolean).join(' ') ||
                    person.linkedinUrn
                  }}
                </div>
                <div class="text-caption text-medium-emphasis">
                  {{
                    person.currentTitle ||
                    person.headline ||
                    person.currentCompanyName ||
                    'No details'
                  }}
                </div>
              </v-card-text>
            </v-card>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
    <v-card-text v-else-if="!error && !loading" class="text-medium-emphasis">
      {{
        people.length
          ? 'No people match this view.'
          : 'No people yet. Save a profile from LinkedIn to add it here.'
      }}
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
.people-table {
  overflow-x: auto;
}

.status-cell {
  min-width: 150px;
}

.view-select {
  flex: 1 1 180px;
  max-width: 260px;
}

.view-filter {
  flex: 1 1 150px;
  max-width: 220px;
}

.board-lane {
  min-height: 320px;
}

@media (max-width: 1100px) {
  .people-table {
    min-width: 1040px;
  }
}
</style>
