<script setup lang="ts">
import { computed, ref } from 'vue';
import { formatCrmDate } from '@/composables/crm/formatCrmDate';
import { useCrmInteractions } from '@/composables/crm/useCrmInteractions';
import { useCrmNotes } from '@/composables/crm/useCrmNotes';

const activeTab = ref('interactions');
const interactionsQuery = useCrmInteractions(computed(() => activeTab.value === 'interactions'));
const notesQuery = useCrmNotes(computed(() => activeTab.value === 'notes'));
const tabs = computed(() => [
  { value: 'interactions', title: `Interactions (${interactionsQuery.records.value.length})` },
  { value: 'notes', title: `Notes (${notesQuery.records.value.length})` },
]);
</script>

<template>
  <div>
    <v-btn-toggle v-model="activeTab" mandatory divided color="#0073b1" class="mb-4 d-flex">
      <v-btn
        v-for="tab in tabs"
        :key="tab.value"
        :value="tab.value"
        :variant="$vuetify.theme.current.dark ? undefined : 'outlined'"
        style="width: calc(100% / 2)"
      >
        {{ tab.title }}
      </v-btn>
    </v-btn-toggle>

    <v-card v-if="activeTab === 'interactions'" title="Interactions">
      <v-alert v-if="interactionsQuery.error.value" type="error" variant="tonal" class="ma-4">
        Could not load interactions: {{ interactionsQuery.error.value.message }}
        <v-btn size="small" variant="text" @click="interactionsQuery.refetch()">Retry</v-btn>
      </v-alert>
      <v-skeleton-loader
        v-else-if="interactionsQuery.loading.value"
        type="list-item-two-line, list-item-two-line, list-item-two-line"
      />
      <v-list v-else-if="interactionsQuery.records.value.length" lines="two">
        <v-list-item v-for="item in interactionsQuery.records.value" :key="item.id">
          <v-list-item-title>{{ item.summary || item.kind }}</v-list-item-title>
          <v-list-item-subtitle>
            {{ [item.kind, item.channel, item.outcome].filter(Boolean).join(' · ') }}
          </v-list-item-subtitle>
          <template #append>
            <span class="text-body-small text-medium-emphasis">
              {{ formatCrmDate(item.occurredAt) }}
            </span>
          </template>
        </v-list-item>
      </v-list>
      <v-card-text v-else-if="!interactionsQuery.loading.value" class="text-medium-emphasis">
        No interactions yet.
      </v-card-text>
    </v-card>

    <v-card v-else title="Notes">
      <v-alert v-if="notesQuery.error.value" type="error" variant="tonal" class="ma-4">
        Could not load notes: {{ notesQuery.error.value.message }}
        <v-btn size="small" variant="text" @click="notesQuery.refetch()">Retry</v-btn>
      </v-alert>
      <v-skeleton-loader
        v-else-if="notesQuery.loading.value"
        type="list-item-two-line, list-item-two-line, list-item-two-line"
      />
      <v-list v-else-if="notesQuery.records.value.length" lines="two">
        <v-list-item v-for="note in notesQuery.records.value" :key="note.id">
          <v-list-item-title>{{ note.body }}</v-list-item-title>
          <v-list-item-subtitle>
            {{ note.personId ? 'Person' : note.companyId ? 'Company' : 'Unlinked' }} ·
            {{ formatCrmDate(note.createdAt) }}
          </v-list-item-subtitle>
        </v-list-item>
      </v-list>
      <v-card-text v-else-if="!notesQuery.loading.value" class="text-medium-emphasis">
        No notes yet.
      </v-card-text>
    </v-card>
  </div>
</template>
