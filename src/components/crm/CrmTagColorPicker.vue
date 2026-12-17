<script setup lang="ts">
import { crmTagColors } from '@/constants/crm-tag-colors';

const color = defineModel<string>({ required: true });
</script>

<template>
  <fieldset class="color-picker">
    <legend class="text-body-medium mb-2">Color</legend>

    <div role="radiogroup" aria-label="Tag color" class="d-flex flex-wrap ga-2">
      <v-tooltip
        v-for="option in crmTagColors"
        :key="option.value"
        :text="option.name"
        location="top"
      >
        <template #activator="{ props: tooltipProps }">
          <v-btn
            v-bind="tooltipProps"
            role="radio"
            :aria-checked="color === option.value"
            :aria-label="option.name"
            :color="option.value"
            icon
            size="32"
            variant="flat"
            @click="color = option.value"
          >
            <v-icon v-if="color === option.value" icon="mdi-check" size="18" />
          </v-btn>
        </template>
      </v-tooltip>
    </div>
  </fieldset>
</template>

<style scoped>
.color-picker {
  border: 0;
  padding: 0;
  margin: 0;
}
</style>
