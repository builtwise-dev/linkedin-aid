<script setup lang="ts">
import { computed, ref, type ComponentPublicInstance } from 'vue';
import { PointerSensor } from '@dnd-kit/vue';
import { useSortable } from '@dnd-kit/vue/sortable';
import { useCrmWorkspaceRoute } from '@/composables/crm/useCrmWorkspaceRoute';
import {
  CRM_OBJECT_VIEW_ROUTES,
  crmObjectViewRoute,
} from '@/composables/crm/useCrmObjectViewRoute';
import type { CrmFavoriteView } from '@/store/crm-favorites-store';
import CrmEmojiIcon from './CrmEmojiIcon.vue';

const props = defineProps<{
  view: CrmFavoriteView;
  index: number;
  count: number;
}>();

const emit = defineEmits<{
  edit: [];
  move: [offset: -1 | 1];
  remove: [];
}>();

const { toWorkspaceRoute } = useCrmWorkspaceRoute();

const to = computed(() =>
  toWorkspaceRoute(crmObjectViewRoute(props.view.objectKey, props.view.id)),
);

const objectIcon = computed(() => CRM_OBJECT_VIEW_ROUTES[props.view.objectKey].icon);

const itemElement = ref<ComponentPublicInstance | null>(null);

// The whole item drags once the pointer moves a few pixels, so a plain click still opens it.
// Pointer only: the keyboard sensor would take Enter from the link; the menu moves items instead.
const { isDragging } = useSortable({
  id: computed(() => props.view.id),
  index: computed(() => props.index),
  group: 'favorite-views',
  element: itemElement,
  sensors: [PointerSensor],
});
</script>

<template>
  <v-list-item
    ref="itemElement"
    :to="to"
    :title="view.name"
    :prepend-icon="view.icon ? undefined : objectIcon"
    :lines="false"
    density="compact"
    color="primary"
    class="favorite-item"
    :class="{ 'favorite-item--dragging': isDragging }"
    :draggable="false"
  >
    <template v-if="view.icon" #prepend>
      <CrmEmojiIcon :emoji="view.icon" />
    </template>

    <template #append>
      <v-menu location="end">
        <template #activator="{ props: menuProps }">
          <v-btn
            v-bind="menuProps"
            icon="mdi-dots-horizontal"
            variant="text"
            size="x-small"
            class="favorite-actions"
            :aria-label="`Options for ${view.name}`"
            @click.prevent.stop
          />
        </template>

        <v-list density="compact">
          <v-list-item
            prepend-icon="mdi-pencil-outline"
            title="Edit name and emoji"
            @click="emit('edit')"
          />

          <v-divider class="my-1" />

          <v-list-item
            prepend-icon="mdi-arrow-up"
            title="Move up"
            :disabled="index === 0"
            @click="emit('move', -1)"
          />

          <v-list-item
            prepend-icon="mdi-arrow-down"
            title="Move down"
            :disabled="index === count - 1"
            @click="emit('move', 1)"
          />

          <v-divider class="my-1" />

          <v-list-item
            prepend-icon="mdi-star-off-outline"
            title="Remove from favorites"
            @click="emit('remove')"
          />
        </v-list>
      </v-menu>
    </template>
  </v-list-item>
</template>

<style scoped>
/*
 * Vuetify spaces nav items with `margin-top` on all but the first child. On drag start
 * the dragged item lifts out and its placeholder is no longer first, so the list jumped
 * by that margin. Every favorite takes the gap, as items directly in a group do.
 */
.favorite-item {
  margin-top: 4px;
}

/*
 * The dragged item is fixed at its box's top edge, so a margin would push it down. dnd-kit
 * clears it only in a cascade layer, which unlayered list styles override; this outranks
 * Vuetify's `.v-list--nav .v-list-item:not(:first-child)` as well.
 */
.v-list-item.favorite-item[data-dnd-dragging] {
  margin: 0;
}

.favorite-item--dragging {
  cursor: grabbing;
  opacity: 0.45;
}

.favorite-actions {
  opacity: 0;
  transition: opacity 0.15s;
}

.favorite-item:hover .favorite-actions,
.favorite-item:focus-within .favorite-actions,
.favorite-actions[aria-expanded='true'] {
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  .favorite-actions {
    transition: none;
  }
}
</style>
