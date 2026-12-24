<script setup lang="ts">
import { computed } from 'vue';
import type { CrmPerson } from '@/types/crm/data';
import { fieldOptions } from '@/composables/crm/crmViewQuery';
import { companySummary } from '@/helpers/crm-company-relationship-helper';
import { useCrmObjectDefinition } from '@/composables/crm/useCrmObjectDefinition';
import { useCrmWorkspaceRoute } from '@/composables/crm/useCrmWorkspaceRoute';

const { toWorkspaceRoute } = useCrmWorkspaceRoute();

const { definition } = useCrmObjectDefinition('people');

const stageLabels = computed(() => {
  const field = definition.value?.fields.find((item) => item.key === 'lifecycleStage');

  return new Map(fieldOptions(field).map((option) => [option.value, option.title]));
});

defineProps<{
  people: CrmPerson[];
  loading: boolean;
}>();
</script>

<template>
  <v-card rounded="xl" elevation="0" border>
    <v-card-item class="px-6 py-4">
      <v-card-title class="text-title-large font-weight-bold">Recently updated people</v-card-title>
      <v-card-subtitle>The latest people saved from LinkedIn</v-card-subtitle>
      <template #append>
        <v-btn
          variant="text"
          color="primary"
          append-icon="mdi-arrow-right"
          :to="toWorkspaceRoute('crm-people')"
        >
          View all
        </v-btn>
      </template>
    </v-card-item>
    <v-divider />
    <v-list v-if="people.length" lines="two" class="py-0">
      <v-list-item
        v-for="person in people"
        :key="person.id"
        :title="
          [person.firstName, person.lastName].filter(Boolean).join(' ') ||
          person.publicIdentifier ||
          'Unnamed person'
        "
        :subtitle="
          [person.currentTitle || person.headline, companySummary(person)]
            .filter(Boolean)
            .join(' · ') || 'No role details available'
        "
      >
        <template #prepend>
          <v-avatar color="primary" variant="tonal" class="mr-3">
            <v-img v-if="person.profileImageUrl" :src="person.profileImageUrl" cover />
            <v-icon v-else icon="mdi-account-outline" />
          </v-avatar>
        </template>
        <template #append>
          <v-chip v-if="person.lifecycleStage" size="small" variant="tonal" color="primary">
            {{ stageLabels.get(person.lifecycleStage) ?? person.lifecycleStage }}
          </v-chip>
        </template>
      </v-list-item>
    </v-list>
    <v-empty-state
      v-else-if="!loading"
      icon="mdi-account-search-outline"
      title="No people yet"
      text="Save a person from LinkedIn and it will show up here."
    />
    <v-skeleton-loader v-else type="list-item-avatar-two-line, list-item-avatar-two-line" />
  </v-card>
</template>
