<script setup lang="ts">
import { computed } from 'vue';
import CrmPositionCheckItem from '@/components/crm/CrmPositionCheckItem.vue';
import type { PositionCompanyChoice } from '@/composables/crm/useCrmCompanyReview';
import type { CrmCompany, CrmCompanyDuplicate, CrmPositionCheck } from '@/types/crm/data';

/** Lists companies that may be duplicates and positions with a doubtful link. */
const props = defineProps<{
  companies: readonly CrmCompany[];
  duplicates: readonly CrmCompanyDuplicate[];
  positions: readonly CrmPositionCheck[];
  saving: boolean;
}>();

const isOpen = defineModel<boolean>('open', { required: true });

const emit = defineEmits<{
  merge: [companyIds: string[]];
  dismiss: [duplicate: CrmCompanyDuplicate];
  resolve: [check: CrmPositionCheck, choice: PositionCompanyChoice, applyToSame: boolean];
}>();

const reasons: Record<CrmCompanyDuplicate['reason'], string> = {
  same_name: 'Same name',
  similar_name: 'Similar names on one profile',
};

const pairs = computed(() => {
  const names = new Map(props.companies.map((company) => [company.id, company.name]));

  return props.duplicates.map((duplicate) => ({
    duplicate,
    key: `${duplicate.companyId}:${duplicate.duplicateId}`,
    name: names.get(duplicate.companyId) ?? 'Company',
    duplicateName: names.get(duplicate.duplicateId) ?? 'Company',
  }));
});
</script>

<template>
  <v-dialog v-model="isOpen" max-width="640" scrollable>
    <v-card title="Review companies">
      <v-card-text class="d-flex flex-column ga-6">
        <v-empty-state
          v-if="!pairs.length && !positions.length"
          icon="mdi-check-circle-outline"
          title="Nothing to review"
          text="Possible duplicates and doubtful LinkedIn links appear here."
        />

        <section v-if="pairs.length">
          <h2 class="text-title-small mb-2">Possible duplicates</h2>

          <div class="d-flex flex-column ga-3">
            <v-sheet
              v-for="{ duplicate, key, name, duplicateName } in pairs"
              :key="key"
              border
              rounded="lg"
              class="d-flex flex-column ga-3 pa-4"
            >
              <div>
                <div class="text-body-medium">
                  <strong>{{ duplicateName }}</strong>
                  and
                  <strong>{{ name }}</strong>
                </div>

                <div class="text-body-small text-medium-emphasis">
                  {{ reasons[duplicate.reason] }}. {{ duplicateName }} has no LinkedIn page.
                </div>
              </div>

              <div class="d-flex flex-wrap ga-2">
                <v-btn
                  variant="tonal"
                  color="primary"
                  size="small"
                  class="text-none"
                  :disabled="saving"
                  @click="emit('merge', [duplicate.companyId, duplicate.duplicateId])"
                >
                  Merge
                </v-btn>

                <v-btn
                  variant="text"
                  size="small"
                  class="text-none"
                  :disabled="saving"
                  @click="emit('dismiss', duplicate)"
                >
                  Not the same
                </v-btn>
              </div>
            </v-sheet>
          </div>
        </section>

        <section v-if="positions.length">
          <h2 class="text-title-small mb-2">Check company</h2>

          <div class="d-flex flex-column ga-3">
            <CrmPositionCheckItem
              v-for="check in positions"
              :key="check.positionId"
              :check="check"
              :companies="companies"
              :saving="saving"
              @resolve="(choice, applyToSame) => emit('resolve', check, choice, applyToSame)"
            />
          </div>
        </section>
      </v-card-text>

      <v-card-actions>
        <v-spacer />

        <v-btn variant="text" class="text-none" @click="isOpen = false">Close</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
