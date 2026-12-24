<script setup lang="ts">
import { computed, ref } from 'vue';
import CrmCompanySelect from '@/components/crm/CrmCompanySelect.vue';
import type { PositionCompanyChoice } from '@/composables/crm/useCrmCompanyReview';
import type { CrmCompany, CrmPositionCheck } from '@/types/crm/data';

/** Asks which company a position is at when its LinkedIn link looks wrong. */
const props = defineProps<{
  check: CrmPositionCheck;
  companies: readonly CrmCompany[];
  saving: boolean;
}>();

const emit = defineEmits<{
  resolve: [choice: PositionCompanyChoice, applyToSame: boolean];
}>();

const isChoosing = ref(false);
const applyToSame = ref(true);

const linkedName = computed(
  () =>
    props.companies.find((company) => company.id === props.check.companyId)?.name ??
    props.check.companyPageName,
);

const person = computed(() =>
  [props.check.personName || 'Unnamed person', props.check.title].filter(Boolean).join(' · '),
);

const applyLabel = computed(() =>
  props.check.sameLinkCount > 1
    ? `Apply to everyone with this name and link (${props.check.sameLinkCount} positions now)`
    : 'Apply to everyone with this name and link',
);

function choose(companyId: string | string[] | null) {
  if (typeof companyId === 'string') emit('resolve', { companyId }, applyToSame.value);
}
</script>

<template>
  <v-sheet border rounded="lg" class="pa-4">
    <div class="text-body-small text-medium-emphasis mb-1">{{ person }}</div>

    <div class="text-body-medium">
      On the profile:
      <strong>{{ check.companyName }}</strong>
    </div>

    <div class="text-body-medium mb-2">
      Linked page:
      <strong>{{ check.companyPageName }}</strong>
    </div>

    <v-checkbox
      v-model="applyToSame"
      :label="applyLabel"
      color="primary"
      density="compact"
      hide-details
      class="mb-2"
    />

    <div class="d-flex flex-wrap ga-2">
      <v-btn
        v-if="check.companyId"
        variant="tonal"
        size="small"
        class="text-none"
        :disabled="saving"
        @click="choose(check.companyId)"
      >
        Link is right: {{ linkedName }}
      </v-btn>

      <v-btn
        v-if="check.companyName"
        variant="tonal"
        size="small"
        class="text-none"
        :disabled="saving"
        @click="emit('resolve', { companyName: check.companyName }, applyToSame)"
      >
        Use {{ check.companyName }}
      </v-btn>

      <v-btn
        v-if="!isChoosing"
        variant="text"
        size="small"
        class="text-none"
        :disabled="saving"
        @click="isChoosing = true"
      >
        Another company
      </v-btn>
    </div>

    <CrmCompanySelect
      v-if="isChoosing"
      :model-value="null"
      :companies="companies"
      label="Choose the company"
      variant="outlined"
      density="comfortable"
      autofocus
      hide-details
      :disabled="saving"
      class="mt-3"
      @update:model-value="choose"
    />
  </v-sheet>
</template>
