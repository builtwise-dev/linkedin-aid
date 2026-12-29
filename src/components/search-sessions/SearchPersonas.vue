<script lang="ts" setup>
import { computed } from 'vue';
import { db } from '@/db/schema';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import { normalizePersonaSearchId } from '@/helpers/urn';
import { useDataStore } from '@/store/data-store';

const { personasMap, companiesMap, searchSessionsMap } = useDataStore();
const { confirmAction } = useConfirmDialog();
const { notifySuccess } = useSnackbar();

const sessionCounts = computed(() => {
  const counts = new Map<string, number>();

  Object.values(searchSessionsMap.value).forEach(({ personaId }) => {
    if (!personaId) return;

    const id = normalizePersonaSearchId(personaId);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  });

  return counts;
});

const pluralize = (count: number, one: string, many: string) =>
  `${count.toLocaleString('en')} ${count === 1 ? one : many}`;

const personas = computed(() =>
  Object.values(personasMap.value)
    .map(({ id, name, filters, insightsByCompany }) => {
      const filterGroups = filters
        .map(({ singleFilterMetadata: filter }) => ({
          title: filter?.searchFilterConfig?.title || filter?.type || 'Other',
          values: (filter?.values ?? [])
            .map(({ displayValue, selectionType }) =>
              selectionType === 'EXCLUDED' ? `not ${displayValue}` : displayValue,
            )
            .join(', '),
        }))
        .filter(({ values }) => values);

      const insights = Object.entries(insightsByCompany);

      const companies = insights
        .filter(([, { leadCount }]) => leadCount > 0)
        .sort(([, a], [, b]) => b.leadCount - a.leadCount)
        .map(([urn, { leadCount }]) => ({
          urn,
          name: companiesMap.value[urn]?.main?.name ?? `Company ${urn.split(':').pop()}`,
          leads: pluralize(leadCount, 'lead', 'leads'),
        }));

      return {
        id,
        name,
        filterGroups,
        companies,
        emptyCompanyCount: insights.length - companies.length,
        summary: [
          pluralize(sessionCounts.value.get(id) ?? 0, 'session', 'sessions'),
          pluralize(insights.length, 'company', 'companies'),
          filterGroups.map(({ values }) => values).join(', '),
        ]
          .filter(Boolean)
          .join(' · '),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name)),
);

const removePersona = async (id: string) => {
  await db.personas.delete(id);
  notifySuccess('Persona removed.');
};

const clearPersonas = async () => {
  const confirmed = await confirmAction({
    title: 'Clear all stored personas?',
    message:
      'Search sessions stay, but their persona names are hidden until LinkedIn lists the personas again.',
    confirmText: 'Clear',
  });
  if (!confirmed) return;

  await db.personas.clear();
  notifySuccess('Personas cleared.');
};
</script>

<template>
  <v-expansion-panels variant="accordion" flat>
    <v-expansion-panel class="border rounded">
      <v-expansion-panel-title>
        <v-icon icon="mdi-account-group-outline" size="20" class="mr-3" />
        Personas ({{ personas.length }})
      </v-expansion-panel-title>

      <v-expansion-panel-text>
        <div v-if="personas.length === 0" class="text-body-medium text-medium-emphasis">
          Open a company in Sales Navigator to load its personas.
        </div>

        <template v-else>
          <v-expansion-panels variant="accordion" flat>
            <v-expansion-panel v-for="persona in personas" :key="persona.id">
              <v-expansion-panel-title class="px-2 py-3">
                <div class="persona-heading">
                  <div class="text-body-large">{{ persona.name }}</div>

                  <div class="text-body-medium text-medium-emphasis text-truncate">
                    {{ persona.summary }}
                  </div>
                </div>
              </v-expansion-panel-title>

              <v-expansion-panel-text>
                <dl class="persona-details text-body-medium">
                  <template v-for="group in persona.filterGroups" :key="group.title">
                    <dt class="text-medium-emphasis">{{ group.title }}</dt>
                    <dd>{{ group.values }}</dd>
                  </template>

                  <dt class="text-medium-emphasis">Companies</dt>
                  <dd>
                    <div v-for="company in persona.companies" :key="company.urn">
                      {{ company.name }} · {{ company.leads }}
                    </div>

                    <div v-if="persona.emptyCompanyCount > 0" class="text-medium-emphasis">
                      {{ pluralize(persona.emptyCompanyCount, 'company', 'companies') }} with no
                      leads
                    </div>

                    <div v-else-if="persona.companies.length === 0" class="text-medium-emphasis">
                      None captured yet
                    </div>
                  </dd>
                </dl>

                <v-btn
                  variant="text"
                  color="error"
                  size="small"
                  class="mt-3"
                  @click="removePersona(persona.id)"
                >
                  Remove persona
                </v-btn>
              </v-expansion-panel-text>
            </v-expansion-panel>
          </v-expansion-panels>

          <div class="d-flex justify-end mt-2">
            <v-btn color="error" variant="outlined" size="small" @click="clearPersonas">
              Clear personas
            </v-btn>
          </div>
        </template>
      </v-expansion-panel-text>
    </v-expansion-panel>
  </v-expansion-panels>
</template>

<style scoped>
.persona-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding-right: 16px;
}

.persona-details {
  display: grid;
  grid-template-columns: minmax(120px, max-content) minmax(0, 1fr);
  gap: 8px 24px;
}

@media (max-width: 600px) {
  .persona-details {
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
  }
}
</style>
