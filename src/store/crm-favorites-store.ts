import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { gql, type DocumentNode } from '@apollo/client';
import { apolloClient } from '@/graphql/client';
import { workspaceContext } from '@/graphql/workspace-context';
import { storageService } from '@/services/storage-service';
import { useSnackbar } from '@/composables/useSnackbar';
import { CRM_FAVORITE_VIEWS_ORDER_KEY_PREFIX } from '@/constants/workspace';
import { isCrmViewObjectKey, type CrmViewObjectKey } from '@/composables/crm/useCrmObjectViewRoute';
import type { CrmSavedView } from '@/composables/crm/useCrmSavedViews';
import definitionsSource from '@/graphql/operations/crm-object-definitions.graphql?raw';
import savedViewsSource from '@/graphql/operations/crm-saved-views.graphql?raw';
import setFavoriteSource from '@/graphql/operations/set-crm-saved-view-favorite.graphql?raw';

/** A favorite saved view, with the object it belongs to. */
export interface CrmFavoriteView extends CrmSavedView {
  objectKey: CrmViewObjectKey;
}

const definitionsDocument = gql(definitionsSource) as DocumentNode;
const savedViewsDocument = gql(savedViewsSource) as DocumentNode;
const setFavoriteDocument = gql(setFavoriteSource) as DocumentNode;

const orderKey = (workspaceId: string) => `${CRM_FAVORITE_VIEWS_ORDER_KEY_PREFIX}${workspaceId}`;

/**
 * Favorite saved views of the workspace, across objects, in the order the user arranged them.
 * The API only marks views as favorites, so the order is kept in this browser's storage.
 */
export const useCrmFavoritesStore = defineStore('crm-favorites', () => {
  const { notifyError, errorText } = useSnackbar();

  const workspaceId = ref<string>();
  const views = ref<CrmSavedView[]>([]);
  // Object definition ids of the objects whose views can be favorites.
  const objectKeys = ref<Record<string, CrmViewObjectKey>>({});
  const order = ref<string[]>([]);
  const loading = ref(false);
  const loaded = ref(false);

  const favorites = computed<CrmFavoriteView[]>(() => {
    const position = new Map(order.value.map((id, index) => [id, index]));

    return views.value
      .map((view) => ({ ...view, objectKey: objectKeys.value[view.objectId] }))
      .filter((view): view is CrmFavoriteView => Boolean(view.objectKey))
      .sort((a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0));
  });

  const favoriteIds = computed(() => new Set(views.value.map((view) => view.id)));

  function persistOrder() {
    const id = workspaceId.value;
    if (!id) return;

    void storageService.setLocal({ [orderKey(id)]: order.value }).catch((error: unknown) => {
      console.error('Failed to save the order of favorite views.', error);
    });
  }

  /** Keeps every favorite in the order once, dropping views that are no longer favorites. */
  function normalizeOrder(stored: string[]) {
    const ids = views.value.map((view) => view.id);
    const kept = stored.filter((id, index) => ids.includes(id) && stored.indexOf(id) === index);

    return [...kept, ...ids.filter((id) => !kept.includes(id))];
  }

  async function load(id: string, options: { force?: boolean } = {}) {
    if (!options.force && workspaceId.value === id && (loaded.value || loading.value)) return;

    workspaceId.value = id;
    views.value = [];
    order.value = [];
    loaded.value = false;
    loading.value = true;

    const context = workspaceContext(id);

    try {
      const definitions = await apolloClient.query<{
        crmObjectDefinitions: Array<{ id: string; key: string }>;
      }>({
        query: definitionsDocument,
        variables: { workspaceId: id },
        context,
      });

      const objects = (definitions.data?.crmObjectDefinitions ?? []).filter((object) =>
        isCrmViewObjectKey(object.key),
      );

      const results = await Promise.all(
        objects.map((object) =>
          apolloClient.query<{ crmSavedViews: CrmSavedView[] }>({
            query: savedViewsDocument,
            variables: { objectId: object.id },
            fetchPolicy: 'network-only',
            context,
          }),
        ),
      );

      const stored = await storageService.getLocal(orderKey(id));

      // The workspace changed while this loaded; its own load owns the favorites now.
      if (workspaceId.value !== id) return;

      objectKeys.value = Object.fromEntries(
        objects.map((object) => [object.id, object.key as CrmViewObjectKey]),
      );

      views.value = results
        .flatMap((result) => result.data?.crmSavedViews ?? [])
        .filter((view) => view.isFavorite)
        .map((view) => ({ ...view }));

      const storedOrder = stored?.[orderKey(id)];
      order.value = normalizeOrder(Array.isArray(storedOrder) ? storedOrder.map(String) : []);
      persistOrder();

      loaded.value = true;
    } catch (error) {
      if (workspaceId.value === id) notifyError(errorText(error, 'Could not load favorites.'));
    } finally {
      if (workspaceId.value === id) loading.value = false;
    }
  }

  /** Takes in a saved view that changed elsewhere: adds, updates or drops it as a favorite. */
  function sync(view: CrmSavedView) {
    if (!loaded.value || !objectKeys.value[view.objectId]) return;

    const known = favoriteIds.value.has(view.id);

    if (view.isFavorite) {
      views.value = known
        ? views.value.map((item) => (item.id === view.id ? { ...view } : item))
        : [...views.value, { ...view }];

      if (!order.value.includes(view.id)) {
        order.value = [...order.value, view.id];
        persistOrder();
      }
    } else if (known) {
      forget(view.id);
    }
  }

  /** Drops a view that is no longer a favorite or no longer exists. */
  function forget(viewId: string) {
    views.value = views.value.filter((view) => view.id !== viewId);

    if (order.value.includes(viewId)) {
      order.value = order.value.filter((id) => id !== viewId);
      persistOrder();
    }
  }

  function move(from: number, to: number) {
    const ids = favorites.value.map((view) => view.id);
    if (from === to || from < 0 || to < 0 || from >= ids.length || to >= ids.length) return;

    const [id] = ids.splice(from, 1);
    ids.splice(to, 0, id);

    order.value = ids;
    persistOrder();
  }

  async function unfavorite(viewId: string) {
    const view = views.value.find((item) => item.id === viewId);
    const position = order.value.indexOf(viewId);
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
      views.value = [...views.value, view];
      const ids = order.value.filter((id) => id !== viewId);
      ids.splice(position < 0 ? ids.length : position, 0, viewId);
      order.value = ids;
      persistOrder();

      notifyError(errorText(error, `Could not remove “${view.name}” from favorites.`));
    }
  }

  return {
    workspaceId,
    favorites,
    favoriteIds,
    loading,
    loaded,
    load,
    sync,
    forget,
    move,
    unfavorite,
  };
});
