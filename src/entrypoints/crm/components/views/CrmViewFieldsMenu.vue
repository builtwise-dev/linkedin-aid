<script setup lang="ts">
import { computed, ref } from 'vue';
import type { CrmViewField } from '@/composables/crm/crmViewQuery';
import { getCrmFieldTypeOption } from '@/constants/crm-field-types';

const props = defineProps<{
  fields: CrmViewField[];
}>();

const visibleFields = defineModel<string[]>('visibleFields', { required: true });

const search = ref('');

const fieldByKey = computed(() => new Map(props.fields.map((field) => [field.key, field])));

const matchesSearch = (field: CrmViewField) =>
  field.label.toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase());

const shownFields = computed(() =>
  visibleFields.value
    .map((key) => fieldByKey.value.get(key))
    .filter((field): field is CrmViewField => Boolean(field)),
);

const hiddenFields = computed(() =>
  props.fields.filter((field) => !visibleFields.value.includes(field.key) && matchesSearch(field)),
);

const shownCount = computed(() => shownFields.value.length);

function show(key: string) {
  visibleFields.value = [...visibleFields.value, key];
}

function hide(key: string) {
  visibleFields.value = visibleFields.value.filter((item) => item !== key);
}

function move(key: string, offset: number) {
  const keys = shownFields.value.map((field) => field.key);
  const index = keys.indexOf(key);
  const target = index + offset;
  if (index < 0 || target < 0 || target >= keys.length) return;

  [keys[index], keys[target]] = [keys[target], keys[index]];
  visibleFields.value = keys;
}

function showAll() {
  visibleFields.value = [
    ...shownFields.value.map((field) => field.key),
    ...props.fields
      .filter((field) => !visibleFields.value.includes(field.key))
      .map((field) => field.key),
  ];
}

function hideAll() {
  visibleFields.value = [];
}
</script>

<template>
  <v-menu location="bottom start" :close-on-content-click="false">
    <template #activator="{ props: menuProps }">
      <v-btn
        v-bind="menuProps"
        variant="text"
        prepend-icon="mdi-view-column-outline"
        class="text-none"
      >
        Fields
        <v-chip size="x-small" variant="tonal" class="ml-2">
          {{ shownCount }}/{{ fields.length }}
        </v-chip>
      </v-btn>
    </template>

    <v-card width="340">
      <v-card-text class="pb-0">
        <v-text-field
          v-model="search"
          placeholder="Search fields"
          prepend-inner-icon="mdi-magnify"
          density="compact"
          variant="outlined"
          hide-details
          clearable
          autofocus
        />
      </v-card-text>

      <v-list density="compact" max-height="420" class="py-1">
        <v-list-subheader class="d-flex align-center">Shown in table</v-list-subheader>

        <v-list-item
          v-for="(field, index) in shownFields.filter(matchesSearch)"
          :key="field.key"
          :title="field.label"
          @click="hide(field.key)"
        >
          <template #prepend>
            <v-checkbox-btn :model-value="true" density="compact" tabindex="-1" />

            <v-icon
              :icon="getCrmFieldTypeOption(field.type).icon"
              size="small"
              color="medium-emphasis"
              class="ml-1 mr-3"
            />
          </template>

          <template #append>
            <v-btn
              icon="mdi-chevron-up"
              variant="text"
              size="x-small"
              :aria-label="`Move ${field.label} left`"
              :disabled="index === 0 || Boolean(search)"
              @click.stop="move(field.key, -1)"
            />

            <v-btn
              icon="mdi-chevron-down"
              variant="text"
              size="x-small"
              :aria-label="`Move ${field.label} right`"
              :disabled="index === shownFields.length - 1 || Boolean(search)"
              @click.stop="move(field.key, 1)"
            />
          </template>
        </v-list-item>

        <v-list-item v-if="!shownFields.filter(matchesSearch).length" disabled>
          <v-list-item-subtitle>Only the name column is shown.</v-list-item-subtitle>
        </v-list-item>

        <v-divider class="my-1" />

        <v-list-subheader>Hidden</v-list-subheader>

        <v-list-item
          v-for="field in hiddenFields"
          :key="field.key"
          :title="field.label"
          @click="show(field.key)"
        >
          <template #prepend>
            <v-checkbox-btn :model-value="false" density="compact" tabindex="-1" />

            <v-icon
              :icon="getCrmFieldTypeOption(field.type).icon"
              size="small"
              color="medium-emphasis"
              class="ml-1 mr-3"
            />
          </template>
        </v-list-item>

        <v-list-item v-if="!hiddenFields.length" disabled>
          <v-list-item-subtitle>No hidden fields.</v-list-item-subtitle>
        </v-list-item>
      </v-list>

      <v-divider />

      <v-card-actions>
        <v-btn variant="text" class="text-none" @click="showAll">Show all</v-btn>

        <v-spacer />

        <v-btn variant="text" class="text-none" @click="hideAll">Hide all</v-btn>
      </v-card-actions>
    </v-card>
  </v-menu>
</template>
