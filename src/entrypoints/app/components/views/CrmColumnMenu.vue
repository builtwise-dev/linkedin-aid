<script setup lang="ts">
import { computed } from 'vue';
import { fieldKind, type CrmViewField } from '@/composables/crm/crmViewQuery';
import { getCrmFieldTypeOption } from '@/constants/crm-field-types';

const props = withDefaults(
  defineProps<{
    field: CrmViewField;
    /** Text of the header, when it differs from the field's label. */
    label?: string;
    sorted: false | 'asc' | 'desc';
    /** Position among several sort rules, from 1; shown only when there is more than one. */
    sortPosition?: number;
    showIcon?: boolean;
    canHide?: boolean;
    canMoveLeft?: boolean;
    canMoveRight?: boolean;
  }>(),
  {
    label: '',
    sortPosition: 0,
    showIcon: true,
    canHide: false,
    canMoveLeft: false,
    canMoveRight: false,
  },
);

const emit = defineEmits<{
  sort: [direction: 'asc' | 'desc'];
  clearSort: [];
  filter: [];
  move: [offset: -1 | 1];
  hide: [];
}>();

const headerLabel = computed(() => props.label || props.field.label);

const icon = computed(() => getCrmFieldTypeOption(props.field.type).icon);

// Sort labels read the way the values are ordered.
const sortLabels = computed(() => {
  switch (fieldKind(props.field)) {
    case 'number':
      return { asc: 'Sort 1 → 9', desc: 'Sort 9 → 1' };

    case 'date':
      return { asc: 'Sort oldest first', desc: 'Sort newest first' };

    case 'boolean':
      return { asc: 'Sort unchecked first', desc: 'Sort checked first' };

    case 'select':
      return { asc: 'Sort ascending', desc: 'Sort descending' };

    default:
      return { asc: 'Sort A → Z', desc: 'Sort Z → A' };
  }
});

const canMove = computed(() => props.canMoveLeft || props.canMoveRight);
</script>

<template>
  <v-menu location="bottom start" offset="4">
    <template #activator="{ props: menuProps, isActive }">
      <v-btn
        v-bind="menuProps"
        :active="isActive"
        :aria-label="`${headerLabel} column actions`"
        variant="text"
        rounded="0"
        :ripple="false"
        block
        class="column-button text-none"
      >
        <template v-if="showIcon" #prepend>
          <v-icon :icon="icon" color="medium-emphasis" />
        </template>

        <span class="column-label">{{ headerLabel }}</span>

        <span v-if="sorted" class="column-sort text-primary">
          <v-icon :icon="sorted === 'asc' ? 'mdi-arrow-up' : 'mdi-arrow-down'" size="14" />

          <span v-if="sortPosition" class="text-label-medium">{{ sortPosition }}</span>
        </span>

        <template #append>
          <v-icon icon="mdi-chevron-down" class="column-chevron" />
        </template>
      </v-btn>
    </template>

    <v-list density="compact" min-width="220">
      <v-list-subheader class="text-truncate">{{ field.label }}</v-list-subheader>

      <v-list-item
        prepend-icon="mdi-sort-ascending"
        :title="sortLabels.asc"
        :active="sorted === 'asc'"
        color="primary"
        @click="emit('sort', 'asc')"
      />

      <v-list-item
        prepend-icon="mdi-sort-descending"
        :title="sortLabels.desc"
        :active="sorted === 'desc'"
        color="primary"
        @click="emit('sort', 'desc')"
      />

      <v-list-item
        v-if="sorted"
        prepend-icon="mdi-sort-variant-remove"
        title="Remove sort"
        @click="emit('clearSort')"
      />

      <v-divider class="my-1" />

      <v-list-item
        prepend-icon="mdi-filter-variant-plus"
        title="Filter by this field"
        @click="emit('filter')"
      />

      <template v-if="canMove || canHide">
        <v-divider class="my-1" />

        <v-list-item
          v-if="canMove"
          prepend-icon="mdi-arrow-left"
          title="Move left"
          :disabled="!canMoveLeft"
          @click="emit('move', -1)"
        />

        <v-list-item
          v-if="canMove"
          prepend-icon="mdi-arrow-right"
          title="Move right"
          :disabled="!canMoveRight"
          @click="emit('move', 1)"
        />

        <v-list-item
          v-if="canHide"
          prepend-icon="mdi-eye-off-outline"
          title="Hide field"
          @click="emit('hide')"
        />
      </template>
    </v-list>
  </v-menu>
</template>

<style scoped>
/*
 * Fills the whole header cell, which drops its own padding for it (see `column-header`
 * in CrmObjectViews), so the label lines up with the text in the cells below.
 */
.column-button {
  height: var(--v-table-header-height, 40px);
  justify-content: flex-start;
  padding: 0 16px;
  font-size: inherit;
  font-weight: inherit;
  letter-spacing: normal;
}

/*
 * The content takes the free space, which pushes the chevron to the end while it keeps
 * its own start margin, so it never touches a long label.
 */
.column-button :deep(.v-btn__content) {
  flex: 1 1 auto;
  justify-content: flex-start;
  min-width: 0;
  gap: 4px;
}

.column-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.column-sort {
  display: inline-flex;
  align-items: center;
  gap: 1px;
}

.column-chevron {
  opacity: 0;
  transition: opacity 0.15s ease;
}

.column-button:hover .column-chevron,
.column-button:focus-visible .column-chevron,
.column-button.v-btn--active .column-chevron {
  opacity: var(--v-medium-emphasis-opacity);
}
</style>
