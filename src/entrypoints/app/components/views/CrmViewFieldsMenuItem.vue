<script setup lang="ts">
import { computed, ref, type ComponentPublicInstance } from 'vue';
import { useSortable } from '@dnd-kit/vue/sortable';
import type { CrmViewField } from '@/composables/crm/crmViewQuery';
import { getCrmFieldTypeOption } from '@/constants/crm-field-types';

const props = withDefaults(
  defineProps<{
    field: CrmViewField;
    shown: boolean;
    // Position among the shown fields; only used when the item is sortable.
    index?: number;
    sortable?: boolean;
  }>(),
  {
    index: 0,
    sortable: false,
  },
);

const emit = defineEmits<{
  toggle: [];
}>();

const itemElement = ref<ComponentPublicInstance | null>(null);
const handleElement = ref<ComponentPublicInstance | null>(null);

const { isDragging } = useSortable({
  id: computed(() => props.field.key),
  index: computed(() => props.index),
  group: computed(() => (props.shown ? 'shown-fields' : 'hidden-fields')),
  disabled: computed(() => !props.shown || !props.sortable),
  element: itemElement,
  handle: handleElement,
});
</script>

<template>
  <v-list-item
    ref="itemElement"
    :class="{ 'fields-menu-item--dragging': isDragging }"
    slim
    @click="emit('toggle')"
  >
    <template #prepend>
      <!--
        Not `disabled` during a search: a disabled v-btn ignores pointer events, so a click
        would fall through to the row and hide the field, and the tooltip would not show.
      -->
      <v-btn
        v-if="shown"
        ref="handleElement"
        icon="mdi-drag-vertical"
        variant="text"
        size="small"
        density="comfortable"
        class="drag-handle"
        :class="{ 'drag-handle--disabled': !sortable }"
        :ripple="sortable"
        :tabindex="sortable ? 0 : -1"
        :aria-disabled="!sortable"
        :aria-label="`Reorder ${field.label}`"
        :title="sortable ? 'Drag to reorder' : 'Clear the search to reorder'"
        @click.stop
      />

      <v-checkbox-btn :model-value="shown" density="compact" tabindex="-1" />

      <v-icon :icon="getCrmFieldTypeOption(field.type).icon" size="small" class="ml-2" />
    </template>

    <v-list-item-title class="text-wrap">{{ field.label }}</v-list-item-title>
  </v-list-item>
</template>

<style scoped>
/* A small field-type icon needs less room than Vuetify's default prepend gap. */
.v-list-item {
  --v-list-prepend-gap: 12px;
}

.drag-handle {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  cursor: grab;
  touch-action: none;
}

.drag-handle:active {
  cursor: grabbing;
}

.drag-handle--disabled,
.drag-handle--disabled:active {
  cursor: default;
  opacity: var(--v-disabled-opacity);
}

.fields-menu-item--dragging {
  opacity: 0.45;
}
</style>
