import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  useCrmWorkspaceRoute,
  type CrmWorkspaceRouteName,
  type CrmWorkspaceRouteTo,
  type CrmWorkspaceSimpleRouteName,
} from '@/composables/crm/useCrmWorkspaceRoute';

/** The view shown when no saved view is chosen. */
export const DEFAULT_VIEW_ID = 'default';

/** Objects whose saved views have their own address, keyed by object definition key. */
export const CRM_OBJECT_VIEW_ROUTES = {
  people: { list: 'crm-people', view: 'crm-people-view', icon: 'mdi-account-multiple-outline' },
  companies: { list: 'crm-companies', view: 'crm-companies-view', icon: 'mdi-domain' },
  deals: { list: 'crm-deals', view: 'crm-deals-view', icon: 'mdi-handshake-outline' },
} as const satisfies Record<
  string,
  { list: CrmWorkspaceSimpleRouteName; view: CrmWorkspaceRouteName; icon: string }
>;

export type CrmViewObjectKey = keyof typeof CRM_OBJECT_VIEW_ROUTES;

export function isCrmViewObjectKey(key: string): key is CrmViewObjectKey {
  return Object.hasOwn(CRM_OBJECT_VIEW_ROUTES, key);
}

/** The address of one of an object's views; the default view is the object's list. */
export function crmObjectViewRoute(
  objectKey: CrmViewObjectKey,
  viewId: string,
): CrmWorkspaceRouteTo {
  const routes = CRM_OBJECT_VIEW_ROUTES[objectKey];

  return viewId === DEFAULT_VIEW_ID
    ? routes.list
    : ({ name: routes.view, params: { viewId } } as CrmWorkspaceRouteTo);
}

/** Keeps an object page's selected view in its address. */
export function useCrmObjectViewRoute(objectKey: CrmViewObjectKey) {
  const route = useRoute();
  const router = useRouter();
  const { toWorkspaceRoute } = useCrmWorkspaceRoute();

  const viewId = computed(() =>
    typeof route.params.viewId === 'string' ? route.params.viewId : DEFAULT_VIEW_ID,
  );

  function openView(id: string, options: { replace: boolean }) {
    const to = toWorkspaceRoute(crmObjectViewRoute(objectKey, id));

    void (options.replace ? router.replace(to) : router.push(to));
  }

  return { viewId, openView };
}
