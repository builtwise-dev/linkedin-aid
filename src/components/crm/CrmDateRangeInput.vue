<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { createDateRange, parseDateRange } from '@/composables/crm/crmViewQuery';
import { toLocalDateTime } from '@/helpers/date-helper';

/** Both days included, as `YYYY-MM-DD/YYYY-MM-DD`; empty when no range is chosen. */
const range = defineModel<string>({ required: true });

const menuOpen = ref(false);

/** The first day picked, until the second one completes the range. */
const pendingStart = ref<Date | null>(null);

function setRange(start: Date, end: Date) {
  pendingStart.value = null;
  range.value = createDateRange(
    toLocalDateTime(start).slice(0, 10),
    toLocalDateTime(end).slice(0, 10),
  );
}

/** The Vuetify input works with a list of local `Date` values. */
const pickerDates = computed<Date[]>({
  get: () => {
    if (pendingStart.value) return [pendingStart.value];

    const days = parseDateRange(range.value);
    return days ? days.map((day) => new Date(`${day}T00:00:00`)) : [];
  },
  set: (value) => {
    const dates = value ?? [];

    if (!dates.length) {
      pendingStart.value = null;
      range.value = '';
    } else if (dates.length === 1 && menuOpen.value) {
      pendingStart.value = dates[0];
    } else {
      setRange(dates[0], dates[dates.length - 1]);
      menuOpen.value = false;
    }
  },
});

// Closing the calendar after picking one day chooses just that day.
watch(menuOpen, (open) => {
  if (!open && pendingStart.value) setRange(pendingStart.value, pendingStart.value);
});
</script>

<template>
  <!-- Enter opens the calendar, so it must not submit a surrounding form as well. -->
  <v-date-input
    v-model="pickerDates"
    v-model:menu="menuOpen"
    multiple="range"
    prepend-icon=""
    prepend-inner-icon="mdi-calendar-range-outline"
    variant="outlined"
    weeks-in-month="static"
    :menu-props="{ contentClass: 'crm-date-menu' }"
    @keydown.enter.prevent
  />
</template>

<style src="./crm-date-menu.css"></style>
