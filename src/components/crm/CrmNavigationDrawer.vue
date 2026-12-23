<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useLocalStorage } from '@vueuse/core';
import { DragDropProvider, type DragEndEvent } from '@dnd-kit/vue';
import { isSortable } from '@dnd-kit/vue/sortable';
import { RestrictToVerticalAxis } from '@dnd-kit/abstract/modifiers';
import { RestrictToElement } from '@dnd-kit/dom/modifiers';
import {
  useCrmWorkspaceRoute,
  type CrmWorkspaceSimpleRouteName,
} from '@/composables/crm/useCrmWorkspaceRoute';
import { useCrmFavoritesStore } from '@/store/crm-favorites-store';
import CrmFavoriteViewItem from './CrmFavoriteViewItem.vue';
import CrmViewDetailsDialog, { type CrmViewDetails } from './CrmViewDetailsDialog.vue';

type NavigationItem = {
  title: string;
  icon: string;
  to: CrmWorkspaceSimpleRouteName;
  exact?: boolean;
};
type NavigationGroup = {
  groupName: string;
  icon: string;
  items: NavigationItem[];
};

const emit = defineEmits<{ openCommandPalette: [] }>();
const { workspaceId, toWorkspaceRoute } = useCrmWorkspaceRoute();

const primaryItems: NavigationItem[] = [
  { title: 'Home', icon: 'mdi-home-outline', to: 'crm-home', exact: true },
  { title: 'Calendar', icon: 'mdi-calendar-month-outline', to: 'crm-calendar' },
  { title: 'Meetings', icon: 'mdi-video-outline', to: 'crm-meetings' },
  { title: 'Tasks', icon: 'mdi-check-circle-outline', to: 'crm-tasks' },
];

const navigationGroups: NavigationGroup[] = [
  {
    groupName: 'Engage',
    icon: 'mdi-bullhorn-outline',
    items: [
      { title: 'Actions', icon: 'mdi-lightning-bolt-outline', to: 'crm-actions' },
      { title: 'Messaging', icon: 'mdi-message-outline', to: 'crm-messaging' },
      { title: 'Sequences', icon: 'mdi-format-list-numbered', to: 'crm-sequences' },
      { title: 'Workflows', icon: 'mdi-graph-outline', to: 'crm-workflows' },
      { title: 'Activity', icon: 'mdi-timeline-text-outline', to: 'crm-activity' },
    ],
  },
  {
    groupName: 'Data',
    icon: 'mdi-database-outline',
    items: [
      { title: 'People', icon: 'mdi-account-multiple-outline', to: 'crm-people' },
      { title: 'Companies', icon: 'mdi-domain', to: 'crm-companies' },
      { title: 'Deals', icon: 'mdi-handshake-outline', to: 'crm-deals' },
    ],
  },
];

const FAVORITES_GROUP = 'Favorites';

const groupNames = [...navigationGroups.map((group) => group.groupName), FAVORITES_GROUP];

// Every group starts expanded; the ones users collapse stay collapsed after a reload.
// Saving the collapsed groups, not the opened ones, keeps groups added later expanded.
const collapsedGroups = useLocalStorage<string[]>('crm-navigation-collapsed-groups', [], {
  // Collapsing a group in one tab leaves other open tabs as they are.
  listenToStorageChanges: false,
});

const openedGroups = computed<string[]>({
  get: () => groupNames.filter((name) => !collapsedGroups.value.includes(name)),
  set: (opened) => {
    collapsedGroups.value = groupNames.filter((name) => !opened.includes(name));
  },
});

type GroupOpenChange = {
  id: unknown;
  value: boolean;
  opened: Set<unknown>;
  event?: Event;
};

// Only clicks open or close a group. Vuetify's own strategies also open the group of any
// link matching the route, without an event: a favorite's route is under its object's, so
// it would open Data, and a reload would reopen a collapsed group.
const clickOpenStrategy = {
  open: ({ id, value, opened, event }: GroupOpenChange) => {
    if (!event) return opened;

    if (value) opened.add(id);
    else opened.delete(id);

    return opened;
  },
  select: () => null,
};

// Favorites

const favoritesStore = useCrmFavoritesStore();

const route = useRoute();

// An open favorite is highlighted in Favorites, so its object's link stays plain. While
// favorites load, any open view may be one, so the link waits rather than flashing active.
const objectLinkPlain = computed(() => {
  const viewId = route.params.viewId;
  if (typeof viewId !== 'string') return false;

  return favoritesStore.loading || favoritesStore.favoriteIds.has(viewId);
});

const favoritesList = ref<HTMLElement | null>(null);

// Favorites only move up and down, and stay within their own list.
const favoriteDragModifiers = [
  RestrictToVerticalAxis,
  RestrictToElement.configure({ element: () => favoritesList.value }),
];

watch(
  workspaceId,
  (id) => {
    if (id) void favoritesStore.load(id);
  },
  { immediate: true },
);

// The favorite whose name and emoji are being edited.
const editedFavoriteId = ref<string | null>(null);

const editedFavorite = computed(() =>
  favoritesStore.favorites.find((view) => view.id === editedFavoriteId.value),
);

const editDialogOpen = computed({
  get: () => Boolean(editedFavorite.value),
  set: (open) => {
    if (!open) editedFavoriteId.value = null;
  },
});

async function saveFavoriteDetails({ name, icon }: CrmViewDetails) {
  const id = editedFavoriteId.value;
  if (!id) return;

  // A failed save keeps the dialog open, with what was typed.
  if (await favoritesStore.updateDetails(id, name, icon)) editedFavoriteId.value = null;
}

function handleFavoriteDragEnd(event: DragEndEvent) {
  if (event.canceled) return;

  const { source } = event.operation;
  if (!isSortable(source)) return;

  void favoritesStore.move(source.initialIndex, source.index);
}
</script>

<template>
  <v-navigation-drawer width="264" color="surface">
    <template #prepend>
      <v-list-item class="px-6 py-4">
        <template #prepend>
          <v-avatar color="primary" rounded="lg" size="40">
            <v-icon icon="mdi-linkedin" color="white" />
          </v-avatar>
        </template>
        <v-list-item-title class="text-title-medium font-weight-bold">
          LinkedIn AID
        </v-list-item-title>
        <v-list-item-subtitle>CRM workspace</v-list-item-subtitle>
      </v-list-item>
      <div class="px-3 pb-2">
        <v-btn
          block
          prepend-icon="mdi-magnify"
          :variant="$vuetify.theme.current.dark ? 'tonal' : undefined"
          class="justify-space-between"
          @click="emit('openCommandPalette')"
        >
          Search CRM
          <template #append>
            <v-hotkey keys="cmd+k" display-mode="icon" platform="auto" />
          </template>
        </v-btn>
      </div>
      <v-divider />
    </template>

    <v-list
      v-model:opened="openedGroups"
      :open-strategy="clickOpenStrategy"
      class="crm-navigation"
      nav
    >
      <v-list-item
        v-for="item in primaryItems"
        :key="item.to"
        :to="toWorkspaceRoute(item.to)"
        :exact="item.exact"
        :prepend-icon="item.icon"
        :title="item.title"
        :lines="false"
        density="compact"
        color="primary"
      />

      <v-divider class="mt-1" />

      <v-list-group
        v-for="group in navigationGroups"
        :key="group.groupName"
        :value="group.groupName"
      >
        <template #activator="{ props }">
          <v-list-item
            v-bind="props"
            :title="group.groupName"
            :prepend-icon="group.icon"
            density="compact"
          />
        </template>

        <v-list-item
          v-for="item in group.items"
          :key="item.to"
          :to="toWorkspaceRoute(item.to)"
          :exact="item.exact"
          :active="objectLinkPlain ? false : undefined"
          :prepend-icon="item.icon"
          :title="item.title"
          :lines="false"
          density="compact"
          color="primary"
        />
      </v-list-group>

      <v-list-group :value="FAVORITES_GROUP">
        <template #activator="{ props }">
          <v-list-item
            v-bind="props"
            :title="FAVORITES_GROUP"
            prepend-icon="mdi-star-outline"
            density="compact"
          />
        </template>

        <v-skeleton-loader
          v-if="!favoritesStore.loaded && favoritesStore.loading"
          type="list-item@2"
          aria-label="Loading favorites"
          class="favorites-skeleton"
        />

        <DragDropProvider
          v-else-if="favoritesStore.favorites.length"
          :modifiers="favoriteDragModifiers"
          @drag-end="handleFavoriteDragEnd"
        >
          <div ref="favoritesList">
            <CrmFavoriteViewItem
              v-for="(view, index) in favoritesStore.favorites"
              :key="view.id"
              :view="view"
              :index="index"
              :count="favoritesStore.favorites.length"
              @edit="editedFavoriteId = view.id"
              @move="void favoritesStore.move(index, index + $event)"
              @remove="favoritesStore.unfavorite(view.id)"
            />
          </div>
        </DragDropProvider>

        <v-list-item
          v-else
          title="No favorites yet"
          subtitle="Star a saved view to pin it here."
          disabled
          density="compact"
        />
      </v-list-group>
    </v-list>

    <template #append>
      <v-divider />
      <v-list nav>
        <v-list-item
          :to="{ name: 'crm-settings-general' }"
          prepend-icon="mdi-cog-outline"
          append-icon="mdi-arrow-right"
          title="CRM settings"
        />
      </v-list>
    </template>

    <CrmViewDetailsDialog
      v-model:open="editDialogOpen"
      :name="editedFavorite?.name"
      :icon="editedFavorite?.icon"
      :loading="favoritesStore.saving"
      @submit="saveFavoriteDetails"
    />
  </v-navigation-drawer>
</template>

<style scoped>
/* The skeleton sits in the drawer's indented group, so it takes the drawer's background. */
.favorites-skeleton {
  background: transparent;
}
</style>
