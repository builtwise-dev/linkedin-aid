<script lang="ts" setup>
import { computed } from 'vue';
import { db } from '@/db/schema';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import { normalizePersonaSearchId } from '@/helpers/urn';
import { useDataStore } from '@/store/data-store';

const { personasMap, searchSessionsMap } = useDataStore();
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

const personas = computed(() =>
  Object.values(personasMap.value)
    .map(({ id, name, filters }) => {
      const sessionCount = sessionCounts.value.get(id) ?? 0;

      return {
        id,
        name,
        sessions: `${sessionCount} ${sessionCount === 1 ? 'session' : 'sessions'}`,
        filters: filters
          .flatMap(({ singleFilterMetadata }) => singleFilterMetadata?.values ?? [])
          .map(({ displayValue, selectionType }) =>
            selectionType === 'EXCLUDED' ? `not ${displayValue}` : displayValue,
          )
          .join(', '),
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
  <v-expansion-panels v-if="personas.length > 0" variant="accordion" flat>
    <v-expansion-panel class="border rounded">
      <v-expansion-panel-title>
        <v-icon icon="mdi-account-group-outline" size="20" class="mr-3" />
        Personas ({{ personas.length }})
      </v-expansion-panel-title>

      <v-expansion-panel-text>
        <v-list density="compact">
          <v-list-item
            v-for="persona in personas"
            :key="persona.id"
            :title="persona.name"
            :subtitle="[persona.sessions, persona.filters].filter(Boolean).join(' · ')"
          >
            <template #append>
              <v-btn
                icon="mdi-close"
                variant="text"
                density="comfortable"
                size="small"
                title="Remove persona"
                :aria-label="`Remove persona ${persona.name}`"
                @click="removePersona(persona.id)"
              />
            </template>
          </v-list-item>
        </v-list>

        <div class="d-flex justify-end mt-2">
          <v-btn color="error" variant="outlined" size="small" @click="clearPersonas">
            Clear personas
          </v-btn>
        </div>
      </v-expansion-panel-text>
    </v-expansion-panel>
  </v-expansion-panels>
</template>
