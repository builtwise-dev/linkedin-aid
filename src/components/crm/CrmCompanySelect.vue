<script setup lang="ts">
import { computed, ref } from 'vue';

interface CompanyOption {
  id: string;
  name: string;
  isTracked: boolean;
}

/**
 * Picks companies. Background companies, which only appear in people's job
 * history, are offered once the user types. Other attributes go to the field.
 */
const props = defineProps<{
  companies: readonly CompanyOption[];
}>();

const model = defineModel<string | string[] | null>({ required: true });

const search = ref('');

const selectedIds = computed(() => new Set([model.value ?? []].flat()));

// A single choice puts its own name in the search box, which is not a search.
const isSearching = computed(() => {
  const term = search.value?.trim();
  if (!term) return false;

  return !props.companies.some(
    (company) => selectedIds.value.has(company.id) && company.name === term,
  );
});

const background = computed(() => props.companies.filter((company) => !company.isTracked));

const items = computed(() => {
  const tracked = props.companies.filter((company) => company.isTracked);

  // Chosen companies stay, so the field can always show their names.
  const others = background.value.filter(
    (company) => isSearching.value || selectedIds.value.has(company.id),
  );
  if (!isSearching.value || !others.length) return [...tracked, ...others];

  return [
    ...tracked,
    ...(tracked.length ? [{ type: 'divider' }] : []),
    { type: 'subheader', name: 'Background companies' },
    ...others,
  ];
});
</script>

<template>
  <v-autocomplete
    v-model="model"
    v-model:search="search"
    :items="items"
    item-title="name"
    item-value="id"
    no-data-text="No companies found"
  >
    <template v-if="background.length && !isSearching" #append-item>
      <div class="text-body-small text-medium-emphasis px-4 py-2">
        Type to also search {{ background.length }} background
        {{ background.length === 1 ? 'company' : 'companies' }}
      </div>
    </template>
  </v-autocomplete>
</template>
