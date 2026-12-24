<script setup lang="ts">
import { reactive, watch } from 'vue';
import type { Deal, DealFormValues, DealPerson, DealStage } from '@/types/crm/deals';
import { crmCurrencyOptions } from '@/constants/crm-currencies';
import CrmCompanySelect from '@/components/crm/CrmCompanySelect.vue';
import CrmDateInput from '@/components/crm/CrmDateInput.vue';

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
            <CrmDateInput v-model="form.expectedCloseAt" label="Expected close" clearable />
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
