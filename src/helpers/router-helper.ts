import type { RouteLocationRaw } from 'vue-router';
import type { RouteList, RouteTo } from '@/types/vue/router';

/**
 * Identity helper for route definitions. It keeps literal route names and paths so
 * `@/types/vue/router` can derive typed route targets from them.
 */
export function defineRoutes<const T extends RouteList>(routes: T): T {
  return routes as T;
}

/**
 * Type-checks a route target (name, params, query) against the given routes:
 * `toRoute<typeof settingsRoutes>({ name: 'crm-settings-workspace-detail', params: { id } })`.
 */
export function toRoute<Routes extends RouteList>(to: RouteTo<Routes>): RouteLocationRaw {
  return (typeof to === 'string' ? { name: to } : to) as RouteLocationRaw;
}
