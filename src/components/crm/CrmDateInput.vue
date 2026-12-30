<script setup lang="ts">
import { computed } from 'vue';
import { toLocalDateTime } from '@/helpers/date-helper';

/** A date as `YYYY-MM-DD`; empty when none is chosen. */
const date = defineModel<string>({ required: true });

/** The Vuetify input works with local `Date` values. */
const pickerDate = computed<Date | null>({
  get: () => (date.value ? new Date(`${date.value}T00:00:00`) : null),
  set: (value) => {
    date.value = value ? toLocalDateTime(value).slice(0, 10) : '';
  },
});
</script>

<template>
  <!-- Enter opens the calendar, so it must not submit a surrounding form as well. -->
  <v-date-input
    v-model="pickerDate"
    prepend-icon=""
    prepend-inner-icon="mdi-calendar-outline"
    variant="outlined"
    weeks-in-month="static"
    :menu-props="{ contentClass: 'crm-date-menu' }"
    @keydown.enter.prevent
  />
</template>

<style src="./crm-date-menu.css"></style>
