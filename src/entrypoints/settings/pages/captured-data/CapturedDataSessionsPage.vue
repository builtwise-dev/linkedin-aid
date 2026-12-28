<script lang="ts" setup>
import { computed } from 'vue';
import { browser } from 'wxt/browser';
import { useDataStore } from '@/store/data-store';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';

const { personasStorage } = useDataStore();

const personasCount = computed(() => {
  const general = personasStorage.value.general.length;
  const byCompany = Object.values(personasStorage.value.byCompany).reduce(
    (acc, val) => acc + val.length,
    0,
  );
  return general + byCompany;
});

const allPersonas = computed(() => {
  const list: { name: string; urn: string; type: string }[] = [];

  personasStorage.value.general.forEach((p) => {
    list.push({ name: p.personaName, urn: p.personaUrn, type: 'General' });
  });

  Object.entries(personasStorage.value.byCompany).forEach(([companyUrn, personas]) => {
    personas.forEach((p) => {
      list.push({
        name: p.personaName,
        urn: p.personaUrn,
        type: `Company ${companyUrn.split(':').pop()}`,
      });
    });
  });

  return list;
});

const removePersona = async (urn: string) => {
  const newStorage = JSON.parse(JSON.stringify(personasStorage.value));

  // Remove from general
  newStorage.general = newStorage.general.filter((p: any) => p.personaUrn !== urn);

  // Remove from byCompany
  Object.keys(newStorage.byCompany).forEach((companyUrn) => {
    newStorage.byCompany[companyUrn] = newStorage.byCompany[companyUrn].filter(
      (p: any) => p.personaUrn !== urn,
    );
    if (newStorage.byCompany[companyUrn].length === 0) {
      delete newStorage.byCompany[companyUrn];
    }
  });

  await browser.storage.session.set({ personas: newStorage });
};

const { confirmAction } = useConfirmDialog();
const { notifySuccess } = useSnackbar();

const clearPersonas = async () => {
  if (
    await confirmAction({
      title: 'Clear all stored personas?',
      message: `${personasCount.value} stored personas will be cleared from session storage.`,
      confirmText: 'Clear',
    })
  ) {
    await browser.storage.session.remove(['personas']);
    notifySuccess('Personas cleared.');
  }
};
</script>

<template>
  <v-card>
    <v-card-item>
      <template #append>
        <v-btn
          v-if="personasCount > 0"
          color="error"
          variant="text"
          size="x-small"
          @click="clearPersonas"
        >
          Clear All
        </v-btn>
      </template>
      <v-card-title class="text-title-small font-weight-bold">
        Stored Personas ({{ personasCount }})
      </v-card-title>
    </v-card-item>

    <v-divider></v-divider>

    <v-card-text>
      <div v-if="allPersonas.length === 0" class="empty-state">
        No personas stored in current session.
      </div>

      <div v-else class="items-list">
        <div v-for="persona in allPersonas" :key="persona.urn" class="item-row">
          <div class="item-info">
            <span class="item-name">{{ persona.name }}</span>
            <span class="item-meta">{{ persona.type }}</span>
          </div>
          <v-btn
            icon
            variant="text"
            size="x-small"
            color="error"
            @click="removePersona(persona.urn)"
            title="Remove"
          >
            <v-icon size="16">mdi-close</v-icon>
          </v-btn>
        </div>
      </div>
    </v-card-text>
  </v-card>
</template>

<style scoped>
.empty-state {
  text-align: center;
  color: #64748b;
  font-size: 0.85rem;
  padding: 12px 0;
}

.items-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.item-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background-color: #f8fafc;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
}

.item-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.item-name {
  font-size: 0.85rem;
  font-weight: 600;
  color: #334155;
}

.item-meta {
  font-size: 0.75rem;
  color: #64748b;
}
</style>
