<script setup lang="ts">
import { computed, ref } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useMutation } from '@vue/apollo-composable';
import CrmCompanySelect from '@/components/crm/CrmCompanySelect.vue';
import CrmDateRangeInput from '@/components/crm/CrmDateRangeInput.vue';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
import CrmTaskList, { type CrmTaskGroup } from '@/components/crm/CrmTaskList.vue';
import { isInDateRange } from '@/composables/crm/crmViewQuery';
import { useCrmCompanies } from '@/composables/crm/useCrmCompanies';
import { useCrmPeople } from '@/composables/crm/useCrmPeople';
import { useCrmTaskDealOptions } from '@/composables/crm/useCrmTaskDealOptions';
import { useCrmTasks } from '@/composables/crm/useCrmTasks';
import type { CrmTask } from '@/types/crm/data';
import { useSnackbar } from '@/composables/useSnackbar';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import createTaskSource from '@/graphql/operations/create-crm-task.graphql?raw';
import deleteTaskSource from '@/graphql/operations/delete-crm-task.graphql?raw';
import updateTaskStatusSource from '@/graphql/operations/update-crm-task-status.graphql?raw';

const { records, loading, error, refetch } = useCrmTasks();
const { records: people } = useCrmPeople();
const { records: companies } = useCrmCompanies();
const { deals } = useCrmTaskDealOptions();
const createMutation = useMutation<
  { createCrmTask: { id: string } },
  {
    input: {
      title: string;
      description?: string;
      dueAt?: string;
      personIds?: string[];
      companyIds?: string[];
      dealIds?: string[];
    };
  }
>(gql(createTaskSource) as DocumentNode);
const statusMutation = useMutation<
  { updateCrmTaskStatus: { id: string; status: string } },
  { taskId: string; status: string }
>(gql(updateTaskStatusSource) as DocumentNode);
const deleteMutation = useMutation<{ deleteCrmTask: boolean }, { taskId: string }>(
  gql(deleteTaskSource) as DocumentNode,
);
const { notifyError, notifySuccess, errorText } = useSnackbar();
const { confirmAction } = useConfirmDialog();
const dialogOpen = ref(false);
const title = ref('');
const description = ref('');
const dueAt = ref('');
const filter = ref<'open' | 'completed' | 'all'>('open');
const dueRange = ref('');
const personIds = ref<string[]>([]);
const companyIds = ref<string[]>([]);
const dealIds = ref<string[]>([]);
const personOptions = computed(() =>
  people.value.map((person) => ({
    id: person.id,
    label:
      [person.firstName, person.lastName].filter(Boolean).join(' ') ||
      person.headline ||
      'Unnamed person',
  })),
);
const dealOptions = computed(() =>
  deals.value.map((deal) => ({
    id: deal.id,
    label: `${deal.title} · ${deal.company.name}`,
  })),
);
const taskTargetLabels = computed(() => {
  const personNames = new Map(personOptions.value.map((person) => [person.id, person.label]));
  const companyNames = new Map(companies.value.map((company) => [company.id, company.name]));
  const dealNames = new Map(dealOptions.value.map((deal) => [deal.id, deal.label]));

  return Object.fromEntries(
    records.value.map((task) => [
      task.id,
      [
        ...task.personIds.map((id) => `Person · ${personNames.get(id) ?? id}`),
        ...task.companyIds.map((id) => `Company · ${companyNames.get(id) ?? id}`),
        ...task.dealIds.map((id) => `Deal · ${dealNames.get(id) ?? id}`),
      ],
    ]),
  );
});
const completed = (task: CrmTask) => task.status.toLowerCase() === 'completed';
const dayStart = (value: Date) =>
  new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
const today = dayStart(new Date());
const visibleTasks = computed(() =>
  records.value
    .filter(
      (task) =>
        (filter.value === 'all' ||
          (filter.value === 'completed' ? completed(task) : !completed(task))) &&
        isInDateRange(task.dueAt, dueRange.value),
    )
    .sort(
      (a, b) =>
        (a.dueAt ? new Date(a.dueAt).getTime() : Number.POSITIVE_INFINITY) -
        (b.dueAt ? new Date(b.dueAt).getTime() : Number.POSITIVE_INFINITY),
    ),
);
const taskGroups = computed<CrmTaskGroup[]>(() => {
  if (filter.value === 'completed') {
    return [{ key: 'completed', title: 'Completed', tasks: visibleTasks.value }];
  }
  const groups = [
    { key: 'overdue', title: 'Overdue', tasks: [] as CrmTask[] },
    { key: 'today', title: 'Today', tasks: [] as CrmTask[] },
    { key: 'upcoming', title: 'Upcoming', tasks: [] as CrmTask[] },
    { key: 'unscheduled', title: 'No due date', tasks: [] as CrmTask[] },
  ];
  for (const task of visibleTasks.value) {
    if (!task.dueAt) groups[3].tasks.push(task);
    else {
      const dueDay = dayStart(new Date(task.dueAt));
      groups[dueDay < today ? 0 : dueDay === today ? 1 : 2].tasks.push(task);
    }
  }
  return groups.filter((group) => group.tasks.length > 0);
});
const openCreate = () => {
  title.value = '';
  description.value = '';
  dueAt.value = '';
  personIds.value = [];
  companyIds.value = [];
  dealIds.value = [];
  dialogOpen.value = true;
};
const openQuickCreate = () => {
  description.value = '';
  dueAt.value = '';
  personIds.value = [];
  companyIds.value = [];
  dealIds.value = [];
  dialogOpen.value = true;
};
const createTask = async () => {
  try {
    await createMutation.mutate({
      variables: {
        input: {
          title: title.value.trim(),
          ...(description.value.trim() ? { description: description.value.trim() } : {}),
          ...(dueAt.value ? { dueAt: new Date(dueAt.value).toISOString() } : {}),
          personIds: personIds.value,
          companyIds: companyIds.value,
          dealIds: dealIds.value,
        },
      },
    });
    await refetch();
    dialogOpen.value = false;
    title.value = '';
    description.value = '';
    dueAt.value = '';
    notifySuccess('Task created.');
  } catch (caught) {
    notifyError(errorText(caught, 'Could not create task.'));
  }
};
const toggleTask = async (task: CrmTask) => {
  try {
    await statusMutation.mutate({
      variables: { taskId: task.id, status: completed(task) ? 'open' : 'completed' },
    });
    await refetch();
    notifySuccess(completed(task) ? 'Task reopened.' : 'Task completed.');
  } catch (caught) {
    notifyError(errorText(caught, 'Could not update task.'));
  }
};
const deleteTask = async (task: CrmTask) => {
  const confirmed = await confirmAction({
    title: 'Delete task?',
    message: `Delete “${task.title}”? This can’t be undone.`,
    confirmText: 'Delete task',
  });
  if (!confirmed) return;

  try {
    await deleteMutation.mutate({ variables: { taskId: task.id } });
    await refetch();
    notifySuccess('Task deleted.');
  } catch (caught) {
    notifyError(errorText(caught, 'Could not delete task.'));
  }
};
</script>

<template>
  <v-container>
    <CrmPageHeading
      eyebrow="FOLLOW-UPS"
      title="My tasks"
      description="A clear view of what needs your attention next."
    />
    <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-5">
      <div class="d-flex flex-wrap align-center ga-3">
        <v-btn-toggle
          v-model="filter"
          mandatory
          divided
          variant="outlined"
          color="primary"
          rounded="lg"
          density="comfortable"
        >
          <v-btn value="open">To do</v-btn>
          <v-btn value="completed">Completed</v-btn>
          <v-btn value="all">All</v-btn>
        </v-btn-toggle>

        <CrmDateRangeInput
          v-model="dueRange"
          label="Due date"
          density="compact"
          width="290"
          class="flex-grow-0"
          clearable
          hide-details
        />

        <span class="text-label-medium text-medium-emphasis">
          {{ visibleTasks.length }} {{ filter === 'completed' ? 'completed' : 'tasks' }}
        </span>
      </div>

      <v-btn color="primary" prepend-icon="mdi-plus" variant="flat" @click="openCreate">
        Add task
      </v-btn>
    </div>

    <v-card rounded="xl" elevation="0" border class="overflow-hidden">
      <v-card-text v-if="filter !== 'completed'" class="pa-3">
        <div class="d-flex align-center ga-2">
          <v-icon color="medium-emphasis" icon="mdi-plus-circle-outline" />

          <v-text-field
            v-model="title"
            placeholder="Add a task…"
            variant="plain"
            density="compact"
            hide-details
            maxlength="300"
            @keydown.enter.prevent="openQuickCreate"
          />

          <v-btn
            v-if="title.trim()"
            size="small"
            color="primary"
            variant="tonal"
            :loading="createMutation.loading.value"
            @click="openQuickCreate"
          >
            Add
          </v-btn>

          <v-btn
            icon="mdi-tune-variant"
            size="small"
            variant="text"
            aria-label="More task options"
            @click="openQuickCreate"
          />
        </div>
      </v-card-text>

      <v-divider v-if="filter !== 'completed'" />

      <CrmTaskList
        :groups="taskGroups"
        :loading="loading"
        :error="error"
        :filter="filter"
        :date-filtered="Boolean(dueRange)"
        :status-updating="statusMutation.loading.value"
        :deleting="deleteMutation.loading.value"
        :target-labels="taskTargetLabels"
        @retry="refetch()"
        @toggle-task="toggleTask"
        @delete-task="deleteTask"
      />
    </v-card>

    <v-dialog v-model="dialogOpen" max-width="560">
      <v-card title="New task" rounded="xl">
        <v-card-text class="d-flex flex-column ga-3">
          <v-text-field v-model="title" label="Task" autofocus maxlength="300" counter />

          <v-textarea v-model="description" label="Description" rows="3" auto-grow />

          <v-text-field v-model="dueAt" label="Due date" type="datetime-local" />

          <div class="text-title-small text-medium-emphasis">Linked records (optional)</div>

          <v-autocomplete
            v-model="personIds"
            :items="personOptions"
            item-title="label"
            item-value="id"
            label="People"
            no-data-text="No people available"
            multiple
            chips
            closable-chips
            hide-selected
          />

          <CrmCompanySelect
            v-model="companyIds"
            :companies="companies"
            label="Companies"
            multiple
            chips
            closable-chips
            hide-selected
          />

          <v-autocomplete
            v-model="dealIds"
            :items="dealOptions"
            item-title="label"
            item-value="id"
            label="Deals"
            no-data-text="No deals available"
            multiple
            chips
            closable-chips
            hide-selected
          />
        </v-card-text>

        <v-card-actions>
          <v-spacer />

          <v-btn variant="text" @click="dialogOpen = false">Cancel</v-btn>

          <v-btn
            color="primary"
            :loading="createMutation.loading.value"
            :disabled="!title.trim()"
            @click="createTask"
          >
            Create task
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>
