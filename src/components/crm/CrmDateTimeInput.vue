<script setup lang="ts">
import { computed } from 'vue';
import { toLocalDateTime } from '@/helpers/date-helper';
import CrmDateInput from './CrmDateInput.vue';

defineProps<{
  label: string;
  error?: string;
  clearable?: boolean;
  autofocus?: boolean;
}>();

/** A local date and time as `YYYY-MM-DDTHH:mm`; empty when none is chosen. */
const dateTime = defineModel<string>({ required: true });

/** A new date starts at midnight; clearing the date clears the time too. */
const date = computed({
  get: () => dateTime.value.slice(0, 10),
  set: (value) => {
    dateTime.value = value && `${value}T${time.value || '00:00'}`;
  },
});

/**
 * A time without a date is for today. The clock reports an empty time while its hour or minute
 * is being retyped, which keeps the last one.
 */
const time = computed<string | null>({
  get: () => dateTime.value.slice(11, 16) || null,
  set: (value) => {
    if (!value) return;

    const day = date.value || toLocalDateTime(new Date()).slice(0, 10);
    dateTime.value = `${day}T${value}`;
  },
});
</script>

<template>
  <v-row density="compact">
    <v-col cols="12" sm="7">
      <CrmDateInput
        v-model="date"
        :label="label"
        :error-messages="error"
        :clearable="clearable"
        :autofocus="autofocus"
        density="comfortable"
        hide-details="auto"
      />
    </v-col>

    <v-col cols="12" sm="5">
      <!-- Enter opens the clock, so it must not submit a surrounding form as well. -->
      <v-time-input
        v-model="time"
        label="Time"
        prepend-icon=""
        prepend-inner-icon="mdi-clock-outline"
        variant="outlined"
        density="comfortable"
        hide-details="auto"
        @keydown.enter.prevent
      />
    </v-col>
  </v-row>
</template>
