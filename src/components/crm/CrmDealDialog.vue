<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import type { Deal, DealFormValues, DealPerson, DealStage } from '@/types/crm/deals';
import { crmCurrencyOptions } from '@/constants/crm-currencies';
import CrmCompanySelect from '@/components/crm/CrmCompanySelect.vue';

const props = defineProps<{
  deal: Deal | null;
  companies: { id: string; name: string; isTracked: boolean }[];
  people: DealPerson[];
  stages: DealStage[];
  saving: boolean;
  defaultStageId: string;
}>();

const isOpen = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ save: [values: DealFormValues] }>();
const form = reactive<DealFormValues>({
  title: '',
  companyId: '',
  stageId: '',
  description: '',
  amount: '',
  currency: 'USD',
  expectedCloseAt: '',
  personIds: [],
});

watch(isOpen, (open) => {
  if (!open) return;
  form.title = props.deal?.title ?? '';
  form.companyId = props.deal?.companyId ?? '';
  form.stageId =
    props.deal?.stageId ??
    props.defaultStageId ??
    props.stages.find((stage) => stage.category === 'open')?.id ??
    '';
  form.description = props.deal?.description ?? '';
  form.amount = props.deal?.amount ?? '';
  form.currency = props.deal?.currency ?? 'USD';
  form.expectedCloseAt = props.deal?.expectedCloseAt?.slice(0, 10) ?? '';
  form.personIds = props.deal?.people.map((entry) => entry.personId) ?? [];
});

/** The form keeps `YYYY-MM-DD`; the date input works with local `Date` values. */
const expectedCloseDate = computed<Date | null>({
  get: () => (form.expectedCloseAt ? new Date(`${form.expectedCloseAt}T00:00:00`) : null),
  set: (date) => {
    if (!date) {
      form.expectedCloseAt = '';
      return;
    }

    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    form.expectedCloseAt = `${date.getFullYear()}-${month}-${day}`;
  },
});

function personName(person: DealPerson) {
  return [person.firstName, person.lastName].filter(Boolean).join(' ') || 'Unnamed person';
}
</script>

<template>
  <v-dialog v-model="isOpen" max-width="680">
    <v-card :title="deal ? 'Edit deal' : 'New deal'">
      <v-card-text>
        <v-text-field v-model="form.title" label="Deal name" variant="outlined" class="mb-2" />
        <CrmCompanySelect
          v-model="form.companyId"
          :companies="companies"
          label="Company"
          variant="outlined"
          class="mb-2"
        />
        <v-select
          v-model="form.personIds"
          :items="people"
          :item-title="personName"
          item-value="id"
          label="People involved"
          multiple
          chips
          closable-chips
          variant="outlined"
          class="mb-2"
        />
        <v-select
          v-model="form.stageId"
          :items="stages"
          item-title="name"
          item-value="id"
          label="Pipeline stage"
          variant="outlined"
          class="mb-2"
        />
        <v-row density="compact">
          <v-col cols="12" sm="4">
            <v-text-field
              v-model="form.amount"
              label="Amount"
              type="number"
              min="0"
              step="0.01"
              variant="outlined"
            />
          </v-col>

          <v-col cols="12" sm="4">
            <v-select
              v-model="form.currency"
              :items="crmCurrencyOptions"
              label="Currency"
              variant="outlined"
            />
          </v-col>

          <v-col cols="12" sm="4">
            <v-date-input
              v-model="expectedCloseDate"
              label="Expected close"
              prepend-icon=""
              prepend-inner-icon="mdi-calendar-outline"
              variant="outlined"
              clearable
              weeks-in-month="static"
              :menu-props="{ contentClass: 'crm-deal-date-menu' }"
            />
          </v-col>
        </v-row>
        <v-textarea v-model="form.description" label="Notes" rows="3" variant="outlined" />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="isOpen = false">Cancel</v-btn>
        <v-btn
          color="primary"
          :loading="saving"
          :disabled="!form.title.trim() || !form.companyId || !form.stageId"
          @click="emit('save', { ...form, personIds: [...form.personIds] })"
        >
          Save deal
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style>
/*
 * With static weeks, the day grid is a weekday row plus 6 weeks of 44px cells and 8px padding:
 * taller than Vuetify's fixed 288px month and year lists. Matching them keeps the menu one size,
 * so it doesn't flip above or below the field when switching views. The menu is teleported, so
 * this style can't be scoped.
 */
.crm-deal-date-menu .v-date-picker-months,
.crm-deal-date-menu .v-date-picker-years {
  height: calc(7 * 44px + 8px);
}
</style>
