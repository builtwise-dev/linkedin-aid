<script setup lang="ts">
import { computed, ref } from 'vue';
import { DragDropProvider, type DragEndEvent } from '@dnd-kit/vue';
import { isSortable } from '@dnd-kit/vue/sortable';
import type { CrmViewField } from '@/composables/crm/crmViewQuery';
import CrmViewFieldsMenuItem from './CrmViewFieldsMenuItem.vue';

const props = defineProps<{
  fields: CrmViewField[];
}>();

const visibleFields = defineModel<string[]>('visibleFields', { required: true });

// The clearable search field sets this to null when cleared.
const search = ref<string | null>('');

const searchTerm = computed(() => search.value?.trim().toLocaleLowerCase() ?? '');

const fieldByKey = computed(() => new Map(props.fields.map((field) => [field.key, field])));

const matchesSearch = (field: CrmViewField) =>
  field.label.toLocaleLowerCase().includes(searchTerm.value);

const shownFields = computed(() =>
  visibleFields.value
    .map((key) => fieldByKey.value.get(key))
    .filter((field): field is CrmViewField => Boolean(field)),
);

const hiddenFields = computed(() =>
  props.fields.filter((field) => !visibleFields.value.includes(field.key) && matchesSearch(field)),
);

const filteredShownFields = computed(() => shownFields.value.filter(matchesSearch));

const shownCount = computed(() => shownFields.value.length);

// Positions only match the full list, so reordering waits until the search is cleared.
const canReorder = computed(() => !searchTerm.value);

function show(key: string) {
  visibleFields.value = [...visibleFields.value, key];
}

function hide(key: string) {
  visibleFields.value = visibleFields.value.filter((item) => item !== key);
}

function handleDragEnd(event: DragEndEvent) {
  if (event.canceled) return;

  const { source } = event.operation;
  if (!isSortable(source)) return;

  const from = source.initialIndex;
  const to = source.index;
  if (from === to) return;

  const keys = shownFields.value.map((field) => field.key);
  const [key] = keys.splice(from, 1);
  keys.splice(to, 0, key);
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
        <DragDropProvider @drag-end="handleDragEnd">
          <v-list-subheader class="d-flex align-center">Shown in table</v-list-subheader>

          <CrmViewFieldsMenuItem
            v-for="(field, index) in filteredShownFields"
            :key="field.key"
            :field="field"
            :index="index"
            :sortable="canReorder"
            shown
            @toggle="hide(field.key)"
          />

          <v-list-item v-if="!filteredShownFields.length" disabled>
            <v-list-item-subtitle>Only the name column is shown.</v-list-item-subtitle>
          </v-list-item>

          <v-divider class="my-1" />

          <v-list-subheader>Hidden</v-list-subheader>

          <CrmViewFieldsMenuItem
            v-for="field in hiddenFields"
            :key="field.key"
            :field="field"
            :shown="false"
            @toggle="show(field.key)"
          />

          <v-list-item v-if="!hiddenFields.length" disabled>
            <v-list-item-subtitle>No hidden fields.</v-list-item-subtitle>
          </v-list-item>
        </DragDropProvider>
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
