<script setup lang="ts">
import { computed, ref } from 'vue';
import { useWindowVirtualizer } from '@tanstack/vue-virtual';
import { tableFeatures, useTable, type ColumnDef } from '@tanstack/vue-table';
import type { CrmCompany, CrmPerson } from '@/composables/useCrmData';
import { useCrmSave } from '@/composables/useCrmSave';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import { useCrmCompanies, useCrmPeople, formatCrmDate } from '@/composables/useCrmData';

const props = defineProps<{ kind: 'people' | 'companies' }>();
const {
  records: people,
  loading: peopleLoading,
  error: peopleError,
  refetch: refetchPeople,
} = useCrmPeople();
const {
  records: companies,
  loading: companiesLoading,
  error: companiesError,
  refetch: refetchCompanies,
} = useCrmCompanies();
const crmTableFeatures = tableFeatures({});
const peopleColumns: ColumnDef<typeof crmTableFeatures, CrmPerson>[] = [
  { accessorKey: 'firstName' },
  { accessorKey: 'lastName' },
  { accessorKey: 'currentTitle' },
  { accessorKey: 'lifecycleStage' },
];
const companyColumns: ColumnDef<typeof crmTableFeatures, CrmCompany>[] = [
  { accessorKey: 'name' },
  { accessorKey: 'industry' },
  { accessorKey: 'location' },
  { accessorKey: 'lifecycleStage' },
];
const peopleTable = useTable({
  features: crmTableFeatures,
  columns: peopleColumns,
  data: people,
  getRowId: (person: CrmPerson) => person.id,
});
const companiesTable = useTable({
  features: crmTableFeatures,
  columns: companyColumns,
  data: companies,
  getRowId: (company: CrmCompany) => company.id,
});
const peopleRows = computed(() => peopleTable.getRowModel().rows);
const companyRows = computed(() => companiesTable.getRowModel().rows);
const peopleVirtualizer = useWindowVirtualizer(
  computed(() => ({
    count: props.kind === 'people' ? peopleRows.value.length : 0,
    estimateSize: () => 88,
    getItemKey: (index: number) => peopleRows.value[index]?.id ?? index,
    overscan: 8,
  })),
);
const companiesVirtualizer = useWindowVirtualizer(
  computed(() => ({
    count: props.kind === 'companies' ? companyRows.value.length : 0,
    estimateSize: () => 88,
    getItemKey: (index: number) => companyRows.value[index]?.id ?? index,
    overscan: 8,
  })),
);
const {
  deletePerson,
  deleteCompany,
  removingPerson,
  removingCompany,
  updatePersonStatus,
  updateCompanyStatus,
  linkPersonToCompany,
  unlinkPersonFromCompany,
} = useCrmSave();
const companyDialogOpen = ref(false);
const selectedPerson = ref<CrmPerson | null>(null);
const selectedCompanyId = ref<string | null>(null);
const roleTitle = ref('');
const relationshipIsCurrent = ref(false);
const availableCompanies = computed(() => {
  const linkedIds = new Set(
    selectedPerson.value?.companyRelationships.map((relationship) => relationship.companyId) ?? [],
  );
  return companies.value.filter((company) => !linkedIds.has(company.id));
});

const openCompanyDialog = (person: CrmPerson) => {
  selectedPerson.value = person;
  selectedCompanyId.value = null;
  roleTitle.value = '';
  relationshipIsCurrent.value = false;
  companyDialogOpen.value = true;
};

const refreshSelectedPerson = async () => {
  await refetchPeople();
  selectedPerson.value =
    people.value.find((person) => person.id === selectedPerson.value?.id) ?? null;
};

const { confirmAction } = useConfirmDialog();
const { notifySuccess, notifyError, errorText } = useSnackbar();

const run = async (action: () => Promise<unknown>, failure: string, success?: string) => {
  try {
    await action();
    if (success) notifySuccess(success);
  } catch (error) {
    notifyError(errorText(error, failure));
  }
};

const addCompanyRelationship = async () => {
  if (!selectedPerson.value || !selectedCompanyId.value) return;
  const personId = selectedPerson.value.id;
  const companyId = selectedCompanyId.value;
  await run(
    async () => {
      await linkPersonToCompany({
        variables: {
          personId,
          companyId,
          roleTitle: roleTitle.value || undefined,
          isCurrent: relationshipIsCurrent.value,
        },
      });
      selectedCompanyId.value = null;
      roleTitle.value = '';
      await refreshSelectedPerson();
    },
    'Could not link company.',
    'Company linked.',
  );
};

const removeCompanyRelationship = async (companyId: string) => {
  if (!selectedPerson.value) return;
  const personId = selectedPerson.value.id;
  await run(
    async () => {
      await unlinkPersonFromCompany({ variables: { personId, companyId } });
      await refreshSelectedPerson();
    },
    'Could not unlink company.',
    'Company unlinked.',
  );
};

const removePerson = async (personId: string) => {
  const person = people.value.find((item) => item.id === personId);
  const personName =
    [person?.firstName, person?.lastName].filter(Boolean).join(' ') || 'This person';
  if (
    !(await confirmAction({
      title: `Remove ${personName} from your CRM?`,
      message: 'Their CRM record and linked activity will be removed.',
      confirmText: 'Remove',
    }))
  )
    return;
  await run(
    async () => {
      await deletePerson({ variables: { personId } });
      await refetchPeople();
    },
    'Could not remove person.',
    'Person removed from CRM.',
  );
};

const setPersonLifecycle = (personId: string, lifecycleStage: string) =>
  run(async () => {
    await updatePersonStatus({ variables: { personId, lifecycleStage } });
    await refetchPeople();
  }, 'Could not update lifecycle stage.');
const setPersonConnection = (personId: string, connectionStatus: string) =>
  run(async () => {
    await updatePersonStatus({ variables: { personId, connectionStatus } });
    await refetchPeople();
  }, 'Could not update connection status.');
const setPersonOutreach = (personId: string, outreachStatus: string) =>
  run(async () => {
    await updatePersonStatus({ variables: { personId, outreachStatus } });
    await refetchPeople();
  }, 'Could not update outreach status.');
const setCompanyLifecycle = (companyId: string, lifecycleStage: string) =>
  run(async () => {
    await updateCompanyStatus({ variables: { companyId, lifecycleStage } });
    await refetchCompanies();
  }, 'Could not update lifecycle stage.');
const setCompanyClassification = (companyId: string, accountClassification: string) =>
  run(async () => {
    await updateCompanyStatus({ variables: { companyId, accountClassification } });
    await refetchCompanies();
  }, 'Could not update classification.');

const personLifecycleOptions = [
  { title: 'Lead', value: 'lead' },
  { title: 'Qualified', value: 'qualified' },
  { title: 'Customer', value: 'customer' },
];
const connectionOptions = [
  { title: 'Not connected', value: 'not_connected' },
  { title: 'Request sent', value: 'connection_requested' },
  { title: 'Connected', value: 'connected' },
];
const outreachOptions = [
  { title: 'Not contacted', value: 'not_contacted' },
  { title: 'Contacted', value: 'contacted' },
  { title: 'Replied', value: 'replied' },
];
const companyLifecycleOptions = [
  { title: 'Prospect', value: 'prospect' },
  { title: 'Customer', value: 'customer' },
  { title: 'Former customer', value: 'former_customer' },
];
const companyClassificationOptions = [
  { title: 'Target', value: 'target' },
  { title: 'Active account', value: 'active_account' },
  { title: 'Partner', value: 'partner' },
];

const removeCompany = async (companyId: string) => {
  const company = companies.value.find((item) => item.id === companyId);
  if (
    !(await confirmAction({
      title: `Remove ${company?.name ?? 'this company'} from your CRM?`,
      message: 'The company record and its CRM relationships will be removed.',
      confirmText: 'Remove',
    }))
  )
    return;
  await run(
    async () => {
      await deleteCompany({ variables: { companyId } });
      await refetchCompanies();
    },
    'Could not remove company.',
    'Company removed from CRM.',
  );
};
</script>

<template>
  <div>
    <v-card v-if="kind === 'people'" title="People" class="mb-4">
      <v-alert v-if="peopleError" type="error" variant="tonal" class="ma-4">
        Could not load people: {{ peopleError.message }}
        <v-btn size="small" variant="text" @click="refetchPeople()">Retry</v-btn>
      </v-alert>
      <v-skeleton-loader
        v-else-if="peopleLoading"
        type="list-item-two-line, list-item-two-line, list-item-two-line"
      />
      <v-list
        v-else-if="people.length"
        lines="two"
        class="virtual-list"
        :style="{ height: `${peopleVirtualizer.getTotalSize()}px` }"
      >
        <div
          v-for="virtualRow in peopleVirtualizer.getVirtualItems()"
          :key="String(virtualRow.key)"
          :data-index="virtualRow.index"
          :ref="(element) => element && peopleVirtualizer.measureElement(element as Element)"
          class="virtual-list__row"
          :style="{ transform: `translateY(${virtualRow.start}px)` }"
        >
          <v-list-item
            v-for="person in peopleRows[virtualRow.index]
              ? [peopleRows[virtualRow.index].original]
              : []"
            :key="person.id"
          >
            <v-list-item-title>
              {{
                [person.firstName, person.lastName].filter(Boolean).join(' ') || person.linkedinUrn
              }}
            </v-list-item-title>
            <v-list-item-subtitle>
              {{ person.currentTitle || person.headline || 'No title' }} ·
              {{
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
                    :items="personLifecycleOptions"
                    label="Lifecycle"
                    density="compact"
                    variant="outlined"
                    hide-details
                    @update:model-value="setPersonLifecycle(person.id, $event)"
                  />
                  <v-select
                    :model-value="person.connectionStatus"
                    :items="connectionOptions"
                    label="LinkedIn"
                    density="compact"
                    variant="outlined"
                    hide-details
                    @update:model-value="setPersonConnection(person.id, $event)"
                  />
                  <v-select
                    :model-value="person.outreachStatus"
                    :items="outreachOptions"
                    label="Outreach"
                    density="compact"
                    variant="outlined"
                    hide-details
                    @update:model-value="setPersonOutreach(person.id, $event)"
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
      <v-card-text v-else-if="!peopleLoading" class="text-medium-emphasis">
        No people yet. Save a profile from LinkedIn to add it here.
      </v-card-text>
    </v-card>

    <v-card v-if="kind === 'companies'" title="Companies" class="mb-4">
      <v-alert v-if="companiesError" type="error" variant="tonal" class="ma-4">
        Could not load companies: {{ companiesError.message }}
        <v-btn size="small" variant="text" @click="refetchCompanies()">Retry</v-btn>
      </v-alert>
      <v-skeleton-loader
        v-else-if="companiesLoading"
        type="list-item-two-line, list-item-two-line, list-item-two-line"
      />
      <v-list
        v-else-if="companies.length"
        lines="two"
        class="virtual-list"
        :style="{ height: `${companiesVirtualizer.getTotalSize()}px` }"
      >
        <div
          v-for="virtualRow in companiesVirtualizer.getVirtualItems()"
          :key="String(virtualRow.key)"
          :data-index="virtualRow.index"
          :ref="(element) => element && companiesVirtualizer.measureElement(element as Element)"
          class="virtual-list__row"
          :style="{ transform: `translateY(${virtualRow.start}px)` }"
        >
          <v-list-item
            v-for="company in companyRows[virtualRow.index]
              ? [companyRows[virtualRow.index].original]
              : []"
            :key="company.id"
          >
            <v-list-item-title>{{ company.name }}</v-list-item-title>
            <v-list-item-subtitle>
              {{
                [company.industry, company.location].filter(Boolean).join(' · ') ||
                company.linkedinUrn
              }}
              · {{ company.peopleCount ?? 0 }} people
            </v-list-item-subtitle>
            <template #append>
              <div class="d-flex align-center ga-3">
                <div class="company-status-grid">
                  <v-select
                    :model-value="company.lifecycleStage"
                    :items="companyLifecycleOptions"
                    label="Lifecycle"
                    density="compact"
                    variant="outlined"
                    hide-details
                    @update:model-value="setCompanyLifecycle(company.id, $event)"
                  />
                  <v-select
                    :model-value="company.accountClassification"
                    :items="companyClassificationOptions"
                    label="Classification"
                    density="compact"
                    variant="outlined"
                    hide-details
                    @update:model-value="setCompanyClassification(company.id, $event)"
                  />
                </div>
                <div class="text-caption text-medium-emphasis">
                  {{ formatCrmDate(company.updatedAt) }}
                </div>
                <v-btn
                  size="small"
                  variant="text"
                  color="error"
                  :loading="removingCompany"
                  aria-label="Remove company from CRM"
                  @click="removeCompany(company.id)"
                >
                  Remove
                </v-btn>
              </div>
            </template>
          </v-list-item>
        </div>
      </v-list>
      <v-card-text v-else-if="!companiesLoading" class="text-medium-emphasis">
        No companies yet.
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
            <v-chip
              v-for="relationship in selectedPerson.companyRelationships"
              :key="relationship.companyId"
              closable
              @click:close="removeCompanyRelationship(relationship.companyId)"
            >
              {{ relationship.company.name }}
              <template v-if="relationship.roleTitle">· {{ relationship.roleTitle }}</template>
              <v-icon
                v-if="relationship.isCurrent"
                icon="mdi-check-circle"
                size="small"
                class="ml-1"
              />
            </v-chip>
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
  </div>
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
</style>

<style scoped>
.person-status-grid {
  display: grid;
  grid-template-columns: repeat(3, 140px);
  gap: 8px;
}
.company-status-grid {
  display: grid;
  grid-template-columns: repeat(2, 150px);
  gap: 8px;
}
@media (max-width: 1100px) {
  .person-status-grid {
    grid-template-columns: 1fr;
  }
  .company-status-grid {
    grid-template-columns: 1fr;
  }
}
</style>
