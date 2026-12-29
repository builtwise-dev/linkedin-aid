<script lang="ts" setup>
import { computed, ref } from 'vue';
import { db } from '@/db/schema';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import { normalizePersonaSearchId } from '@/helpers/urn';
import { useDataStore } from '@/store/data-store';

const { personasMap, companiesMap, searchSessionsMap } = useDataStore();
const { confirmAction } = useConfirmDialog();
const { notifySuccess } = useSnackbar();

const isOpen = ref(false);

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
      const sessionCount = sessionCounts.value.get(id) ?? 0;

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
        sessionCount,
        companyCount: insights.length,
        companies,
        emptyCompanyCount: insights.length - companies.length,
        summary: [
          pluralize(sessionCount, 'session', 'sessions'),
          pluralize(insights.length, 'company', 'companies'),
          filterGroups.map(({ values }) => values).join(', '),
        ]
          .filter(Boolean)
          .join(' · '),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name)),
);

const removePersona = async ({
  id,
  name,
  sessionCount,
  companyCount,
}: (typeof personas.value)[number]) => {
  const effects = [
    sessionCount > 0 &&
      `${pluralize(sessionCount, 'search session', 'search sessions')} will stay, but may not show the persona's name until LinkedIn lists it again.`,
    companyCount > 0 &&
      `Lead counts for ${pluralize(companyCount, 'company', 'companies')} will be removed.`,
  ].filter(Boolean);

  const confirmed = await confirmAction({
    title: `Remove "${name}"?`,
    message: effects.join(' ') || 'The persona will be removed from this device.',
    confirmText: 'Remove',
  });
  if (!confirmed) return;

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
  <!-- The fixed height keeps the dialog still while rows open and close; the list scrolls instead. -->
  <v-dialog
    v-model="isOpen"
    max-width="720"
    :height="personas.length > 0 ? 'min(640px, calc(100dvh - 48px))' : undefined"
    scrollable
    aria-label="Personas"
  >
    <template #activator="{ props: dialogProps }">
      <v-btn
        v-bind="dialogProps"
        variant="outlined"
        size="small"
        prepend-icon="mdi-account-group-outline"
      >
        Personas ({{ personas.length }})
      </v-btn>
    </template>

    <v-card class="h-100">
      <v-card-title class="d-flex align-center">
        Personas ({{ personas.length }})

        <v-spacer />

        <v-btn
          icon="mdi-close"
          variant="text"
          density="comfortable"
          title="Close"
          aria-label="Close"
          @click="isOpen = false"
        />
      </v-card-title>

      <v-divider />

      <v-card-text>
        <div v-if="personas.length === 0" class="text-body-medium text-medium-emphasis">
          Open a company in Sales Navigator to load its personas.
        </div>

        <v-expansion-panels v-else variant="accordion" flat>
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
                    {{ pluralize(persona.emptyCompanyCount, 'company', 'companies') }} with no leads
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
                @click="removePersona(persona)"
              >
                Remove persona
              </v-btn>
            </v-expansion-panel-text>
          </v-expansion-panel>
        </v-expansion-panels>
      </v-card-text>

      <template v-if="personas.length > 0">
        <v-divider />

        <v-card-actions>
          <v-spacer />

          <v-btn color="error" variant="outlined" size="small" @click="clearPersonas">
            Clear personas
          </v-btn>
        </v-card-actions>
      </template>
    </v-card>
  </v-dialog>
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
