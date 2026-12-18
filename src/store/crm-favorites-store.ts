import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { gql, type DocumentNode } from '@apollo/client';
import { apolloClient } from '@/graphql/client';
import { workspaceContext } from '@/graphql/workspace-context';
import { useSnackbar } from '@/composables/useSnackbar';
import { isCrmViewObjectKey, type CrmViewObjectKey } from '@/composables/crm/useCrmObjectViewRoute';
import type { CrmSavedView } from '@/composables/crm/useCrmSavedViews';
import favoriteViewsSource from '@/graphql/operations/crm-favorite-views.graphql?raw';
import reorderFavoritesSource from '@/graphql/operations/reorder-crm-favorite-views.graphql?raw';
import setFavoriteSource from '@/graphql/operations/set-crm-saved-view-favorite.graphql?raw';
import updateSavedViewSource from '@/graphql/operations/update-crm-saved-view.graphql?raw';

/** A favorite saved view of an object that has its own pages. */
export interface CrmFavoriteView extends CrmSavedView {
  objectKey: CrmViewObjectKey;
}

const favoriteViewsDocument = gql(favoriteViewsSource) as DocumentNode;
const reorderFavoritesDocument = gql(reorderFavoritesSource) as DocumentNode;
const setFavoriteDocument = gql(setFavoriteSource) as DocumentNode;
const updateSavedViewDocument = gql(updateSavedViewSource) as DocumentNode;

/** Favorite saved views of the workspace, across objects, in the order the API keeps. */
export const useCrmFavoritesStore = defineStore('crm-favorites', () => {
  const { notifyError, errorText } = useSnackbar();

  const workspaceId = ref<string>();
  // Every favorite of the workspace, in order, as the API returns them.
  const views = ref<CrmSavedView[]>([]);
  const loading = ref(false);
  const loaded = ref(false);
  const saving = ref(false);

  // Each reorder sends the whole order, so only the latest answer may replace the list.
  let reorderRequest = 0;

  const favorites = computed(() =>
    views.value.filter((view): view is CrmFavoriteView => isCrmViewObjectKey(view.objectKey)),
  );

  const favoriteIds = computed(() => new Set(views.value.map((view) => view.id)));

  async function load(id: string, options: { force?: boolean } = {}) {
    if (!options.force && workspaceId.value === id && (loaded.value || loading.value)) return;

    workspaceId.value = id;
    views.value = [];
    loaded.value = false;
    loading.value = true;

    try {
      const result = await apolloClient.query<{ crmFavoriteViews: CrmSavedView[] }>({
        query: favoriteViewsDocument,
        fetchPolicy: 'network-only',
        context: workspaceContext(id),
      });

      // The workspace changed while this loaded; its own load owns the favorites now.
      if (workspaceId.value !== id) return;

      views.value = (result.data?.crmFavoriteViews ?? []).map((view) => ({ ...view }));
      loaded.value = true;
    } catch (error) {
      if (workspaceId.value === id) notifyError(errorText(error, 'Could not load favorites.'));
    } finally {
      if (workspaceId.value === id) loading.value = false;
    }
  }

  /**
   * Takes in a saved view that changed on an object page. A new favorite joins the end, where
   * the API puts it too.
   */
  function sync(view: CrmSavedView) {
    if (!loaded.value) return;

    const known = favoriteIds.value.has(view.id);

    if (view.isFavorite) {
      views.value = known
        ? views.value.map((item) => (item.id === view.id ? { ...view } : item))
        : [...views.value, { ...view }];
    } else if (known) {
      forget(view.id);
    }
  }

  /** Drops a view that is no longer a favorite or no longer exists. */
  function forget(viewId: string) {
    views.value = views.value.filter((view) => view.id !== viewId);
  }

  /** Moves a favorite from one place in `favorites` to another, and saves the new order. */
  async function move(from: number, to: number) {
    const shown = favorites.value.map((view) => view.id);
    if (from === to || from < 0 || to < 0 || from >= shown.length || to >= shown.length) return;

    const [id] = shown.splice(from, 1);
    shown.splice(to, 0, id);

    // The API needs every favorite; ones the drawer does not list keep their place at the end.
    const byId = new Map(views.value.map((view) => [view.id, view]));
    const hidden = views.value.filter((view) => !shown.includes(view.id));
    const ordered = [...shown.map((viewId) => byId.get(viewId)!), ...hidden];

    const previous = views.value;
    const request = ++reorderRequest;
    const workspace = workspaceId.value;

    views.value = ordered;

    try {
      const result = await apolloClient.mutate<{ reorderCrmFavoriteViews: CrmSavedView[] }>({
        mutation: reorderFavoritesDocument,
        variables: { viewIds: ordered.map((view) => view.id) },
        context: workspaceContext(workspace),
      });

      const saved = result.data?.reorderCrmFavoriteViews;
      if (saved && request === reorderRequest && workspaceId.value === workspace) {
        views.value = saved.map((view) => ({ ...view }));
      }
    } catch (error) {
      if (request !== reorderRequest || workspaceId.value !== workspace) return;

      views.value = previous;
      notifyError(errorText(error, 'Could not save the order of favorites.'));

      // Favorites may have changed elsewhere; start again from the API's list.
      if (workspace) void load(workspace, { force: true });
    }
  }

  /** Changes a favorite's name and emoji, keeping its saved configuration. */
  async function updateDetails(viewId: string, name: string, icon: string | null) {
    const view = views.value.find((item) => item.id === viewId);
    if (!view || !name.trim()) return false;

    saving.value = true;

    try {
      const result = await apolloClient.mutate<{ updateCrmSavedView: CrmSavedView }>({
        mutation: updateSavedViewDocument,
        variables: {
          viewId,
          input: {
            layout: view.layout,
            filters: view.filters ?? '{}',
            sorting: view.sorting ?? '{}',
            visibleFields: view.visibleFields ?? '[]',
            name: name.trim(),
            icon,
          },
        },
        context: workspaceContext(workspaceId.value),
      });

      const updated = result.data?.updateCrmSavedView;
      if (updated) sync(updated);

      return Boolean(updated);
    } catch (error) {
      notifyError(errorText(error, `Could not update “${view.name}”.`));
      return false;
    } finally {
      saving.value = false;
    }
  }

  async function unfavorite(viewId: string) {
    const previous = views.value;
    const view = previous.find((item) => item.id === viewId);
    if (!view) return;

    forget(viewId);

    try {
      await apolloClient.mutate({
        mutation: setFavoriteDocument,
        variables: { viewId, isFavorite: false },
        context: workspaceContext(workspaceId.value),
      });
    } catch (error) {
      // Put it back where it was.
      views.value = previous;
      notifyError(errorText(error, `Could not remove “${view.name}” from favorites.`));
    }
  }

  return {
    workspaceId,
    favorites,
    favoriteIds,
    loading,
    loaded,
    saving,
    load,
    sync,
    forget,
    move,
    updateDetails,
    unfavorite,
  };
});
