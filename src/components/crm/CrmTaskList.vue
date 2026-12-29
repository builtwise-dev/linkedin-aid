<script setup lang="ts">
import { formatCrmDate } from '@/composables/crm/formatCrmDate';
import type { CrmTask } from '@/types/crm/data';

export interface CrmTaskGroup {
  key: string;
  title: string;
  tasks: CrmTask[];
}

defineProps<{
  groups: CrmTaskGroup[];
  loading: boolean;
  error?: { message: string } | null;
  filter: 'open' | 'completed' | 'all';
  /** Whether a date range narrows the tasks, which can leave none to show. */
  dateFiltered?: boolean;
  statusUpdating: boolean;
  deleting: boolean;
  targetLabels: Record<string, string[]>;
}>();

const emit = defineEmits<{
  toggleTask: [task: CrmTask];
  deleteTask: [task: CrmTask];
  retry: [];
}>();

const isCompleted = (task: CrmTask) => task.status.toLowerCase() === 'completed';
</script>

<template>
  <v-alert v-if="error" type="error" variant="tonal" class="ma-4">
    Could not load tasks: {{ error.message }}
    <v-btn size="small" variant="text" @click="emit('retry')">Retry</v-btn>
  </v-alert>

  <v-skeleton-loader
    v-else-if="loading"
    type="list-item-two-line, list-item-two-line, list-item-two-line"
  />

  <template v-else-if="groups.length">
    <section v-for="group in groups" :key="group.key">
      <div class="d-flex align-center ga-2 px-5 pt-4 pb-2">
        <span class="text-label-small text-uppercase font-weight-bold">{{ group.title }}</span>
        <v-chip size="x-small" variant="tonal">{{ group.tasks.length }}</v-chip>
      </div>

      <v-list class="pa-0" lines="two">
        <v-list-item v-for="task in group.tasks" :key="task.id" class="task-row">
          <template #prepend>
            <v-checkbox-btn
              :model-value="isCompleted(task)"
              :aria-label="isCompleted(task) ? 'Reopen task' : 'Complete task'"
              :disabled="statusUpdating"
              @update:model-value="emit('toggleTask', task)"
            />
          </template>

          <v-list-item-title
            :class="{ 'text-decoration-line-through text-medium-emphasis': isCompleted(task) }"
          >
            {{ task.title }}
          </v-list-item-title>
          <v-list-item-subtitle>{{ task.description || ' ' }}</v-list-item-subtitle>

          <div v-if="targetLabels[task.id]?.length" class="d-flex flex-wrap ga-1 mt-1">
            <v-chip
              v-for="label in targetLabels[task.id]"
              :key="label"
              size="x-small"
              variant="tonal"
            >
              {{ label }}
            </v-chip>
          </div>

          <template #append>
            <div class="d-flex align-center ga-1">
              <v-chip
                v-if="task.dueAt"
                size="small"
                variant="tonal"
                :color="
                  group.key === 'overdue' ? 'error' : group.key === 'today' ? 'primary' : undefined
                "
                prepend-icon="mdi-calendar-blank-outline"
              >
                {{ formatCrmDate(task.dueAt) }}
              </v-chip>

              <v-btn
                icon="mdi-delete-outline"
                size="small"
                variant="text"
                color="error"
                :disabled="deleting"
                :aria-label="`Delete task: ${task.title}`"
                @click.stop="emit('deleteTask', task)"
              />
            </div>
          </template>
        </v-list-item>
      </v-list>

      <v-divider />
    </section>
  </template>

  <v-card-text v-else-if="dateFiltered" class="text-center py-12">
    <v-icon icon="mdi-filter-remove-outline" size="36" color="medium-emphasis" class="mb-2" />
    <div class="text-body-large font-weight-medium">No tasks due in this date range</div>
    <div class="text-body-medium text-medium-emphasis mt-1">
      Try changing or clearing the dates.
    </div>
  </v-card-text>

  <v-card-text v-else class="text-center py-12">
    <v-icon
      :icon="filter === 'completed' ? 'mdi-check-all' : 'mdi-checkbox-marked-circle-outline'"
      size="36"
      color="medium-emphasis"
      class="mb-2"
    />
    <div class="text-body-large font-weight-medium">
      {{ filter === 'completed' ? 'Nothing completed yet' : 'You’re all caught up' }}
    </div>
    <div class="text-body-medium text-medium-emphasis mt-1">
      {{
        filter === 'completed'
          ? 'Finished tasks will show up here.'
          : 'Add a task to remember your next step.'
      }}
    </div>
  </v-card-text>
</template>

<style scoped>
.task-row:hover {
  background: rgba(var(--v-theme-on-surface), 0.035);
}
</style>
