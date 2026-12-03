import { computed, inject, provide, ref, watch, type InjectionKey, type Ref } from 'vue';
import { useRoute, type RouteLocationRaw } from 'vue-router';
import type { workspaceRoutes } from '@/entrypoints/crm/router/workspace';
import type { RouteName, RouteNamesWithParam, RouteTo, SimpleRouteName } from '@/types/vue/router';

type Routes = typeof workspaceRoutes;

/** The only place that names the workspace route param; everything below derives from it. */
const WORKSPACE_PARAM = 'workspaceId';
type WorkspaceParam = typeof WORKSPACE_PARAM;

/** Routes nested under `/:workspaceId`. */
export type CrmWorkspaceRouteName = RouteNamesWithParam<Routes, WorkspaceParam>;

/** Workspace route target; `workspaceId` is supplied by `toWorkspaceRoute`. */
export type CrmWorkspaceRouteTo = RouteTo<Routes, WorkspaceParam, CrmWorkspaceRouteName>;

/** Workspace routes that can be linked by name alone. */
export type CrmWorkspaceSimpleRouteName = SimpleRouteName<
  Routes,
  WorkspaceParam,
  CrmWorkspaceRouteName
>;

/** Builds a workspace route for an explicit workspace id, e.g. outside the workspace layout. */
export function toWorkspaceRouteFor(
  workspaceId: string,
  to: CrmWorkspaceRouteTo,
): RouteLocationRaw {
  const target: { name: RouteName<Routes>; params?: Record<string, unknown> } & Record<
    string,
    unknown
  > = typeof to === 'string' ? { name: to } : to;
  return {
    ...target,
    params: { ...target.params, [WORKSPACE_PARAM]: workspaceId },
  } as RouteLocationRaw;
}

const stickyWorkspaceIdKey: InjectionKey<Ref<string | undefined>> = Symbol('crmWorkspaceId');

/**
 * Keeps the last valid workspace id from the route, so workspace links keep resolving while the
 * workspace tree unmounts after navigating to a route without `workspaceId` (e.g. `/settings`).
 * Call once in the workspace layout; descendants use `useCrmWorkspaceRoute`.
 */
export function provideCrmWorkspaceRoute() {
  const route = useRoute();
  const workspaceId = ref<string | undefined>();

  watch(
    () => route.params[WORKSPACE_PARAM],
    (id) => {
      if (typeof id === 'string') workspaceId.value = id;
    },
    { immediate: true },
  );

  provide(stickyWorkspaceIdKey, workspaceId);
  return workspaceId;
}

export function useCrmWorkspaceRoute() {
  const route = useRoute();
  const stickyWorkspaceId = inject(stickyWorkspaceIdKey, undefined);
  const workspaceId = computed(() => {
    const routeWorkspaceId = route.params[WORKSPACE_PARAM];
    return typeof routeWorkspaceId === 'string' ? routeWorkspaceId : stickyWorkspaceId?.value;
  });

  function toWorkspaceRoute(to: CrmWorkspaceRouteTo): RouteLocationRaw {
    const id = workspaceId.value;
    return id ? toWorkspaceRouteFor(id, to) : { name: 'crm-entry' };
  }

  return { workspaceId, toWorkspaceRoute };
}
