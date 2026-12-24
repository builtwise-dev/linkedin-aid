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

<style>
/*
 * With static weeks, the day grid is a weekday row plus 6 weeks of 44px cells and 8px padding:
 * taller than Vuetify's fixed 288px month and year lists. Matching them keeps the menu one size,
 * so it doesn't flip above or below the field when switching views. The menu is teleported, so
 * this style can't be scoped.
 */
.crm-date-menu .v-date-picker-months,
.crm-date-menu .v-date-picker-years {
  height: calc(7 * 44px + 8px);
}
</style>
