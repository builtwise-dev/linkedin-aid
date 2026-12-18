<script setup lang="ts">
import { computed } from 'vue';
import { DEFAULT_VIEW_ID, type CrmSavedView } from '@/composables/crm/useCrmSavedViews';
import { useCrmFavoritesStore } from '@/store/crm-favorites-store';
import CrmEmojiIcon from '@/components/crm/CrmEmojiIcon.vue';

const props = defineProps<{
  views: CrmSavedView[];
  selectedViewId: string;
  selectedViewName: string;
  selectedViewIsFavorite: boolean;
  isDirty: boolean;
}>();

const emit = defineEmits<{
  select: [viewId: string];
  'toggle-favorite': [viewId: string];
}>();

const favoritesStore = useCrmFavoritesStore();

// In the order the favorites are arranged in the navigation drawer.
const favorites = computed(() => {
  const position = new Map(favoritesStore.favorites.map((view, index) => [view.id, index]));

  return props.views
    .filter((view) => view.isFavorite)
    .sort((a, b) => (position.get(a.id) ?? Infinity) - (position.get(b.id) ?? Infinity));
});

// Emoji of the selected saved view; the default view has none.
const selectedIcon = computed(
  () => props.views.find((view) => view.id === props.selectedViewId)?.icon ?? null,
);

const others = computed(() => props.views.filter((view) => !view.isFavorite));
</script>

<template>
  <div class="d-flex align-center ga-1">
    <v-menu location="bottom start" :close-on-content-click="false">
      <template #activator="{ props: menuProps, isActive }">
        <v-btn
          v-bind="menuProps"
          variant="tonal"
          class="text-none view-selector-button"
          :prepend-icon="selectedIcon ? undefined : 'mdi-table-eye'"
          :append-icon="isActive ? 'mdi-chevron-up' : 'mdi-chevron-down'"
        >
          <template v-if="selectedIcon" #prepend>
            <CrmEmojiIcon :emoji="selectedIcon" />
          </template>

          <span class="text-truncate">{{ selectedViewName }}</span>

          <v-badge v-if="isDirty" dot inline color="primary" class="ml-1" title="Unsaved changes" />
        </v-btn>
      </template>

      <template #default="{ isActive }">
        <v-card min-width="280" max-width="360">
          <v-list density="compact" nav>
            <v-list-item
              title="Default view"
              subtitle="All records, default columns"
              :active="selectedViewId === DEFAULT_VIEW_ID"
              color="primary"
              prepend-icon="mdi-table"
              @click="
                emit('select', DEFAULT_VIEW_ID);
                isActive.value = false;
              "
            />

            <template v-if="favorites.length">
              <v-divider class="my-1" />

              <v-list-subheader>Favorites</v-list-subheader>

              <v-list-item
                v-for="item in favorites"
                :key="`favorite-${item.id}`"
                :title="item.name"
                :active="item.id === selectedViewId"
                color="primary"
                :prepend-icon="item.icon ? undefined : 'mdi-table'"
                @click="
                  emit('select', item.id);
                  isActive.value = false;
                "
              >
                <template v-if="item.icon" #prepend>
                  <CrmEmojiIcon :emoji="item.icon" />
                </template>

                <template #append>
                  <v-btn
                    icon="mdi-star"
                    color="amber-darken-2"
                    variant="text"
                    size="small"
                    density="comfortable"
                    :aria-label="`Remove ${item.name} from favorites`"
                    @click.stop="emit('toggle-favorite', item.id)"
                  />
                </template>
              </v-list-item>
            </template>

            <template v-if="others.length">
              <v-divider class="my-1" />

              <v-list-subheader>Saved views</v-list-subheader>
            </template>

            <v-list-item
              v-for="item in others"
              :key="item.id"
              :title="item.name"
              :active="item.id === selectedViewId"
              color="primary"
              :prepend-icon="item.icon ? undefined : 'mdi-table'"
              @click="
                emit('select', item.id);
                isActive.value = false;
              "
            >
              <template v-if="item.icon" #prepend>
                <CrmEmojiIcon :emoji="item.icon" />
              </template>

              <template #append>
                <v-btn
                  icon="mdi-star-outline"
                  variant="text"
                  size="small"
                  density="comfortable"
                  :aria-label="`Add ${item.name} to favorites`"
                  @click.stop="emit('toggle-favorite', item.id)"
                />
              </template>
            </v-list-item>

            <v-list-item v-if="!views.length" disabled>
              <v-list-item-subtitle>
                No saved views yet. Change filters, sorting or fields, then save them as a view.
              </v-list-item-subtitle>
            </v-list-item>
          </v-list>
        </v-card>
      </template>
    </v-menu>

    <v-btn
      v-if="selectedViewId !== DEFAULT_VIEW_ID"
      :icon="selectedViewIsFavorite ? 'mdi-star' : 'mdi-star-outline'"
      :color="selectedViewIsFavorite ? 'amber-darken-2' : undefined"
      :aria-pressed="selectedViewIsFavorite"
      :aria-label="selectedViewIsFavorite ? 'Remove view from favorites' : 'Add view to favorites'"
      :title="selectedViewIsFavorite ? 'Remove from favorites' : 'Add to favorites'"
      variant="text"
      density="comfortable"
      @click="emit('toggle-favorite', selectedViewId)"
    />
  </div>
</template>

<style scoped>
.view-selector-button {
  max-width: 280px;
}
</style>
