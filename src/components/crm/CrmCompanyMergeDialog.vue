<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import CrmCompanySelect from '@/components/crm/CrmCompanySelect.vue';
import type { CrmCompany } from '@/types/crm/data';

/** Merges companies into one of them, which the member picks. */
const props = defineProps<{
  companies: readonly CrmCompany[];
  /** Companies to start with; more can be added. */
  companyIds: readonly string[];
  saving: boolean;
}>();

const isOpen = defineModel<boolean>('open', { required: true });

const emit = defineEmits<{
  merge: [keptId: string, mergedIds: string[], keptName: string];
}>();

const chosenIds = ref<string[]>([]);
const keptId = ref('');

const chosen = computed(() =>
  chosenIds.value.flatMap((id) => props.companies.find((company) => company.id === id) ?? []),
);

const activity = (company: CrmCompany) => (company.peopleCount ?? 0) + (company.deals?.length ?? 0);

/** The one with a LinkedIn page, then the one members work with, then the most used. */
const suggestedId = computed(
  () =>
    [...chosen.value].sort(
      (left, right) =>
        Number(!!right.linkedinUrn) - Number(!!left.linkedinUrn) ||
        Number(right.isTracked) - Number(left.isTracked) ||
        activity(right) - activity(left),
    )[0]?.id ?? '',
);

watch(
  isOpen,
  (open) => {
    if (!open) return;

    chosenIds.value = [...props.companyIds];
    keptId.value = suggestedId.value;
  },
  { immediate: true },
);

const otherCompanies = computed(() =>
  props.companies.filter((company) => !chosenIds.value.includes(company.id)),
);

function addCompany(id: string | string[] | null) {
  if (typeof id !== 'string') return;

  chosenIds.value.push(id);
  keptId.value = suggestedId.value;
}

function removeCompany(id: string) {
  chosenIds.value = chosenIds.value.filter((chosenId) => chosenId !== id);

  // The member's choice stays unless it is the one that was removed.
  if (keptId.value === id) keptId.value = suggestedId.value;
}

const kept = computed(() => chosen.value.find((company) => company.id === keptId.value));

const merged = computed(() => chosen.value.filter((company) => company.id !== keptId.value));

const plural = (count: number, singular: string, pluralForm: string) =>
  `${count} ${count === 1 ? singular : pluralForm}`;

function describe(company: CrmCompany) {
  return [
    company.linkedinUrn ? 'LinkedIn page' : 'No LinkedIn page',
    plural(company.peopleCount ?? 0, 'person', 'people'),
    plural(company.deals?.length ?? 0, 'deal', 'deals'),
  ].join(' · ');
}

function confirm() {
  if (!kept.value || !merged.value.length) return;

  emit(
    'merge',
    kept.value.id,
    merged.value.map((company) => company.id),
    kept.value.name,
  );
}
</script>

<template>
  <v-dialog v-model="isOpen" max-width="560">
    <v-card title="Merge companies">
      <v-card-text class="d-flex flex-column ga-4">
        <v-radio-group v-model="keptId" label="Company to keep" hide-details>
          <div v-for="company in chosen" :key="company.id" class="d-flex align-center ga-2">
            <v-radio :value="company.id" class="flex-grow-1">
              <template #label>
                <div class="py-1">
                  <div class="text-body-large">{{ company.name }}</div>

                  <div class="text-body-small text-medium-emphasis">{{ describe(company) }}</div>
                </div>
              </template>
            </v-radio>

            <v-btn
              v-if="chosen.length > 1"
              icon="mdi-close"
              variant="text"
              size="small"
              :aria-label="`Remove ${company.name} from the merge`"
              title="Remove from the merge"
              :disabled="saving"
              @click="removeCompany(company.id)"
            />
          </div>
        </v-radio-group>

        <CrmCompanySelect
          :model-value="null"
          :companies="otherCompanies"
          label="Add a company to merge"
          variant="outlined"
          density="comfortable"
          hide-details
          @update:model-value="addCompany"
        />

        <v-alert v-if="kept && merged.length" type="info" variant="tonal" density="compact">
          People, deals, notes, tasks and tags move to {{ kept.name }}. Its own details stay, and
          empty ones are filled in. Deals, notes and tasks cannot be split again later.
        </v-alert>
      </v-card-text>

      <v-card-actions>
        <v-spacer />

        <v-btn variant="text" class="text-none" @click="isOpen = false">Cancel</v-btn>

        <v-btn
          color="primary"
          variant="flat"
          class="text-none"
          :disabled="!kept || !merged.length"
          :loading="saving"
          @click="confirm"
        >
          Merge
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
