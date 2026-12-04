<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@vue/apollo-composable';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import { useCrmCompanies } from '@/composables/crm/useCrmCompanies';
import { useCrmPeople } from '@/composables/crm/useCrmPeople';
import { useCrmSegmentDeals } from '@/composables/crm/useCrmSegmentDeals';
import initiativesSource from '@/graphql/operations/crm-initiatives.graphql?raw';
import statsSource from '@/graphql/operations/crm-initiative-stats.graphql?raw';
import saveSource from '@/graphql/operations/save-crm-initiative.graphql?raw';
import membersSource from '@/graphql/operations/update-crm-initiative-members.graphql?raw';
import deleteSource from '@/graphql/operations/delete-crm-initiative.graphql?raw';
import { useSnackbar } from '@/composables/useSnackbar';
import { useConfirmDialog } from '@/composables/useConfirmDialog';

interface CrmInitiative {
  id: string;
  name: string;
  description?: string | null;
  personIds: string[];
  companyIds: string[];
  dealIds: string[];
  peopleCount: number;
  companiesCount: number;
  dealsCount: number;
  createdAt: string;
  updatedAt: string;
}
interface StatusCount {
  status: string;
  count: number;
}
interface StageCount {
  stage: string;
  currency: string;
  count: number;
  amount: number;
}
interface CurrencyTotal {
  currency: string;
  amount: number;
}
interface CrmInitiativeStats {
  peopleCount: number;
  companiesCount: number;
  dealsCount: number;
  dealValueByCurrency: CurrencyTotal[];
  peopleByLifecycle: StatusCount[];
  companiesByLifecycle: StatusCount[];
  dealsByStage: StageCount[];
}
interface InitiativesResult {
  crmInitiatives: CrmInitiative[];
}
interface StatsResult {
  crmInitiativeStats: CrmInitiativeStats;
}
defineProps<{ embedded?: boolean }>();

const activeInitiative = ref<CrmInitiative | null>(null);
const listQuery = useQuery<InitiativesResult>(gql(initiativesSource) as DocumentNode, {
  fetchPolicy: 'network-only',
});
const statsQuery = useQuery<StatsResult, { initiativeId: string }>(
  gql(statsSource) as DocumentNode,
  {
    variables: () => ({ initiativeId: activeInitiative.value?.id ?? '' }),
    enabled: computed(() => !!activeInitiative.value),
    fetchPolicy: 'network-only',
  },
);
const saveMutation = useMutation<
  { saveCrmInitiative: CrmInitiative },
  { input: { id?: string; name: string; description?: string } }
>(gql(saveSource) as DocumentNode);
const { mutate: saveInitiative, loading: saving } = saveMutation;
const membersMutation = useMutation<
  { updateCrmInitiativeMembers: CrmInitiative },
  {
    input: { initiativeId: string; personIds: string[]; companyIds: string[]; dealIds: string[] };
  }
>(gql(membersSource) as DocumentNode);
const { mutate: updateMembers, loading: savingMembers } = membersMutation;
const deleteMutation = useMutation<{ deleteCrmInitiative: boolean }, { initiativeId: string }>(
  gql(deleteSource) as DocumentNode,
);
const { mutate: deleteInitiative } = deleteMutation;
const { records: people } = useCrmPeople();
const { records: companies } = useCrmCompanies();
const { deals } = useCrmSegmentDeals();
const { notifyError, notifySuccess, errorText } = useSnackbar();
const { confirmAction } = useConfirmDialog();

const initiatives = computed(() => listQuery.result.value?.crmInitiatives ?? []);
const stats = computed(() => statsQuery.result.value?.crmInitiativeStats ?? null);
watch(
  initiatives,
  (items) => {
    if (
      !activeInitiative.value ||
      !items.some((initiative) => initiative.id === activeInitiative.value?.id)
    ) {
      activeInitiative.value = items[0] ?? null;
    } else {
      activeInitiative.value =
        items.find((initiative) => initiative.id === activeInitiative.value?.id) ??
        activeInitiative.value;
    }
  },
  { immediate: true },
);

const dialogOpen = ref(false);
const editingId = ref<string | undefined>();
const initiativeToDelete = ref<CrmInitiative | null>(null);
const name = ref('');
const description = ref('');
const selectedPeople = ref<string[]>([]);
const selectedCompanies = ref<string[]>([]);
const selectedDeals = ref<string[]>([]);
const peopleOptions = computed(() =>
  people.value.map((person) => ({
    id: person.id,
    label: [person.firstName, person.lastName].filter(Boolean).join(' ') || 'Unnamed person',
    details: `${person.lifecycleStage} · ${person.headline || person.currentCompanyName || 'Person'}`,
  })),
);
const companyOptions = computed(() =>
  companies.value.map((company) => ({
    id: company.id,
    label: company.name,
    details: `${company.lifecycleStage} · ${company.industry || company.location || 'Company'}`,
  })),
);
const dealOptions = computed(() =>
  deals.value.map((deal) => ({
    id: deal.id,
    label: deal.title,
    details: `${deal.company.name} · ${deal.stage.name}`,
  })),
);

function openCreate() {
  editingId.value = undefined;
  name.value = '';
  description.value = '';
  selectedPeople.value = [];
  selectedCompanies.value = [];
  selectedDeals.value = [];
  dialogOpen.value = true;
}
function openEdit(initiative: CrmInitiative) {
  editingId.value = initiative.id;
  name.value = initiative.name;
  description.value = initiative.description ?? '';
  selectedPeople.value = [...initiative.personIds];
  selectedCompanies.value = [...initiative.companyIds];
  selectedDeals.value = [...initiative.dealIds];
  dialogOpen.value = true;
}
async function save() {
  try {
    const result = await saveInitiative({
      variables: {
        input: {
          ...(editingId.value ? { id: editingId.value } : {}),
          name: name.value.trim(),
          description: description.value.trim() || undefined,
        },
      },
    });
    const initiative = result?.data?.saveCrmInitiative;
    if (!initiative) throw new Error('Initiative was not returned by the server.');
    const membersResult = await updateMembers({
      variables: {
        input: {
          initiativeId: initiative.id,
          personIds: selectedPeople.value,
          companyIds: selectedCompanies.value,
          dealIds: selectedDeals.value,
        },
      },
    });
    await listQuery.refetch();
    const updated = membersResult?.data?.updateCrmInitiativeMembers;
    activeInitiative.value =
      initiatives.value.find((item) => item.id === initiative.id) ?? updated ?? initiative;
    await statsQuery.refetch({ initiativeId: initiative.id });
    dialogOpen.value = false;
    notifySuccess(editingId.value ? 'Initiative updated.' : 'Initiative created.');
  } catch (error) {
    notifyError(errorText(error, 'Could not save initiative.'));
  }
}
async function askDelete(initiative: CrmInitiative) {
  const confirmed = await confirmAction({
    title: 'Delete initiative?',
    message: `“${initiative.name}” and its memberships will be deleted. CRM records will not be affected.`,
    confirmText: 'Delete',
  });
  if (!confirmed) return;

  initiativeToDelete.value = initiative;
  await removeInitiative();
}
async function removeInitiative() {
  if (!initiativeToDelete.value) return;
  try {
    await deleteInitiative({ variables: { initiativeId: initiativeToDelete.value.id } });
    if (activeInitiative.value?.id === initiativeToDelete.value.id) activeInitiative.value = null;
    await listQuery.refetch();
    notifySuccess('Initiative deleted.');
  } catch (error) {
    notifyError(errorText(error, 'Could not delete initiative.'));
  }
}

const peopleById = computed(() => new Map(people.value.map((person) => [person.id, person])));
const companiesById = computed(
  () => new Map(companies.value.map((company) => [company.id, company])),
);
const dealsById = computed(() => new Map(deals.value.map((deal) => [deal.id, deal])));
function csvCell(value: unknown) {
  return `"${String(value ?? '').replaceAll('"', '""')}"`;
}
function exportCsv() {
  const initiative = activeInitiative.value;
  if (!initiative) return;
  const rows: unknown[][] = [
    ['Record type', 'Name', 'Status / stage', 'Company', 'Deal value', 'Currency'],
  ];
  for (const id of initiative.personIds) {
    const person = peopleById.value.get(id);
    if (person)
      rows.push([
        'Person',
        [person.firstName, person.lastName].filter(Boolean).join(' '),
        `${person.lifecycleStage}; ${person.connectionStatus}; ${person.outreachStatus}`,
        person.currentCompanyName,
        '',
        '',
      ]);
  }
  for (const id of initiative.companyIds) {
    const company = companiesById.value.get(id);
    if (company)
      rows.push([
        'Company',
        company.name,
        `${company.lifecycleStage}; ${company.accountClassification}`,
        '',
        '',
        '',
      ]);
  }
  for (const id of initiative.dealIds) {
    const deal = dealsById.value.get(id);
    if (deal)
      rows.push([
        'Deal',
        deal.title,
        deal.stage.name,
        deal.company.name,
        deal.amount,
        deal.currency,
      ]);
  }
  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${
    initiative.name
      .trim()
      .replace(/[^a-z0-9-_]+/gi, '-')
      .replace(/^-|-$/g, '') || 'initiative'
  }-members.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString()} ${currency}`;
  }
}
</script>

<template>
  <CrmPageHeading
    v-if="!embedded"
    eyebrow="ORGANIZE"
    title="Initiatives"
    description="Bring people, companies, and deals together, then track the group’s progress."
  />
  <div class="d-flex justify-end mb-4">
    <v-btn color="primary" prepend-icon="mdi-plus" @click="openCreate">New initiative</v-btn>
  </div>
  <v-alert v-if="listQuery.error.value" type="error" variant="tonal" class="mb-4">
    Could not load initiatives: {{ listQuery.error.value.message }}
    <v-btn size="small" variant="text" @click="listQuery.refetch()">Retry</v-btn>
  </v-alert>
  <v-row>
    <v-col cols="12" md="4">
      <v-card rounded="xl" elevation="0" border>
        <v-list v-if="initiatives.length" lines="two">
          <v-list-item
            v-for="initiative in initiatives"
            :key="initiative.id"
            :active="activeInitiative?.id === initiative.id"
            @click="activeInitiative = initiative"
          >
            <v-list-item-title>{{ initiative.name }}</v-list-item-title>
            <v-list-item-subtitle>
              {{ initiative.peopleCount }} people · {{ initiative.companiesCount }} companies ·
              {{ initiative.dealsCount }} deals
            </v-list-item-subtitle>
            <template #append>
              <v-btn
                icon="mdi-pencil-outline"
                size="small"
                variant="text"
                aria-label="Edit initiative"
                @click.stop="openEdit(initiative)"
              />
              <v-btn
                icon="mdi-delete-outline"
                size="small"
                variant="text"
                aria-label="Delete initiative"
                @click.stop="askDelete(initiative)"
              />
            </template>
          </v-list-item>
        </v-list>
        <v-card-text v-else-if="listQuery.loading.value" class="text-medium-emphasis">
          Loading initiatives…
        </v-card-text>
        <v-card-text v-else class="text-medium-emphasis">
          No initiatives yet. Create one to group related CRM records.
        </v-card-text>
      </v-card>
    </v-col>
    <v-col cols="12" md="8">
      <v-card v-if="activeInitiative" rounded="xl" elevation="0" border>
        <v-card-title class="d-flex align-center justify-space-between flex-wrap ga-2">
          <span>{{ activeInitiative.name }}</span>
          <v-btn
            size="small"
            variant="tonal"
            prepend-icon="mdi-download"
            :disabled="
              !activeInitiative.peopleCount &&
              !activeInitiative.companiesCount &&
              !activeInitiative.dealsCount
            "
            @click="exportCsv"
          >
            Export CSV
          </v-btn>
        </v-card-title>
        <v-card-subtitle v-if="activeInitiative.description">
          {{ activeInitiative.description }}
        </v-card-subtitle>
        <v-card-text>
          <v-alert v-if="statsQuery.error.value" type="error" variant="tonal" class="mb-4">
            Could not load initiative statistics.
            <v-btn size="small" variant="text" @click="statsQuery.refetch()">Retry</v-btn>
          </v-alert>
          <v-row v-else>
            <v-col cols="6" sm="3">
              <v-card color="primary" variant="tonal" rounded="lg">
                <v-card-text>
                  <div class="text-caption">People</div>
                  <div class="text-h5">{{ stats?.peopleCount ?? 0 }}</div>
                </v-card-text>
              </v-card>
            </v-col>
            <v-col cols="6" sm="3">
              <v-card color="secondary" variant="tonal" rounded="lg">
                <v-card-text>
                  <div class="text-caption">Companies</div>
                  <div class="text-h5">{{ stats?.companiesCount ?? 0 }}</div>
                </v-card-text>
              </v-card>
            </v-col>
            <v-col cols="6" sm="3">
              <v-card color="success" variant="tonal" rounded="lg">
                <v-card-text>
                  <div class="text-caption">Deals</div>
                  <div class="text-h5">{{ stats?.dealsCount ?? 0 }}</div>
                </v-card-text>
              </v-card>
            </v-col>
            <v-col cols="6" sm="3">
              <v-card color="info" variant="tonal" rounded="lg">
                <v-card-text>
                  <div class="text-caption">Deal value</div>
                  <div
                    v-if="stats?.dealValueByCurrency.length"
                    v-for="total in stats.dealValueByCurrency"
                    :key="total.currency"
                    class="text-body-2 font-weight-medium"
                  >
                    {{ money(total.amount, total.currency) }}
                  </div>
                  <div v-else class="text-body-2">—</div>
                </v-card-text>
              </v-card>
            </v-col>
          </v-row>
          <v-skeleton-loader
            v-if="statsQuery.loading.value"
            type="list-item, list-item"
            class="mt-4"
          />
          <v-row v-else-if="stats" class="mt-2">
            <v-col cols="12" sm="6">
              <div class="text-subtitle-2 mb-2">People by lifecycle</div>
              <div
                v-if="stats.peopleByLifecycle.length"
                v-for="item in stats.peopleByLifecycle"
                :key="item.status"
                class="d-flex justify-space-between py-1"
              >
                <span class="text-capitalize">{{ item.status.replaceAll('_', ' ') }}</span>
                <v-chip size="x-small" variant="tonal">{{ item.count }}</v-chip>
              </div>
              <div v-else class="text-body-2 text-medium-emphasis">No people added.</div>
            </v-col>
            <v-col cols="12" sm="6">
              <div class="text-subtitle-2 mb-2">Companies by lifecycle</div>
              <div
                v-if="stats.companiesByLifecycle.length"
                v-for="item in stats.companiesByLifecycle"
                :key="item.status"
                class="d-flex justify-space-between py-1"
              >
                <span class="text-capitalize">{{ item.status.replaceAll('_', ' ') }}</span>
                <v-chip size="x-small" variant="tonal">{{ item.count }}</v-chip>
              </div>
              <div v-else class="text-body-2 text-medium-emphasis">No companies added.</div>
            </v-col>
            <v-col cols="12">
              <div class="text-subtitle-2 mb-2">Deals by stage</div>
              <v-table v-if="stats.dealsByStage.length" density="compact">
                <thead>
                  <tr>
                    <th>Stage</th>
                    <th>Deals</th>
                    <th>Value</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="item in stats.dealsByStage" :key="`${item.stage}-${item.currency}`">
                    <td>{{ item.stage }}</td>
                    <td>{{ item.count }}</td>
                    <td>{{ money(item.amount, item.currency) }}</td>
                  </tr>
                </tbody>
              </v-table>
              <div v-else class="text-body-2 text-medium-emphasis">No deals added.</div>
            </v-col>
          </v-row>
        </v-card-text>
      </v-card>
      <v-card v-else rounded="xl" elevation="0" border>
        <v-card-text class="text-medium-emphasis">
          Select an initiative to see its statistics.
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>

  <v-dialog v-model="dialogOpen" max-width="760" scrollable>
    <v-card :title="editingId ? 'Edit initiative' : 'Create initiative'" rounded="xl">
      <v-card-text>
        <v-text-field
          v-model="name"
          label="Initiative name"
          variant="outlined"
          maxlength="120"
          class="mb-2"
        />
        <v-textarea
          v-model="description"
          label="Description (optional)"
          variant="outlined"
          rows="2"
          maxlength="2000"
          class="mb-2"
        />
        <div class="text-subtitle-2 mb-2">People</div>
        <v-autocomplete
          v-model="selectedPeople"
          :items="peopleOptions"
          item-title="label"
          item-value="id"
          label="Add people"
          variant="outlined"
          multiple
          chips
          closable-chips
          class="mb-2"
        />
        <div class="text-subtitle-2 mb-2">Companies</div>
        <v-autocomplete
          v-model="selectedCompanies"
          :items="companyOptions"
          item-title="label"
          item-value="id"
          label="Add companies"
          variant="outlined"
          multiple
          chips
          closable-chips
          class="mb-2"
        />
        <div class="text-subtitle-2 mb-2">Deals</div>
        <v-autocomplete
          v-model="selectedDeals"
          :items="dealOptions"
          item-title="label"
          item-value="id"
          label="Add deals"
          variant="outlined"
          multiple
          chips
          closable-chips
        />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="dialogOpen = false">Cancel</v-btn>
        <v-btn
          color="primary"
          :loading="saving || savingMembers"
          :disabled="!name.trim()"
          @click="save"
        >
          Save initiative
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
