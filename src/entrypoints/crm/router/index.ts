import { createRouter, createWebHashHistory } from 'vue-router';
import { apolloClient } from '@/graphql/client';
import { settingsRoutes } from './settings';
import { workspaceRoutes } from './workspace';

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [...settingsRoutes, ...workspaceRoutes],
});

router.afterEach((to, from) => {
  const previousWorkspaceId = from.params.workspaceId;
  const nextWorkspaceId = to.params.workspaceId;
  if (
    typeof previousWorkspaceId === 'string' &&
    typeof nextWorkspaceId === 'string' &&
    previousWorkspaceId !== nextWorkspaceId
  ) {
    void apolloClient.resetStore();
  }
});

const legacyCrmPaths = new Set([
  'people',
  'companies',
  'organize',
  'segments',
  'initiatives',
  'tags',
  'tasks',
  'calendar',
  'messaging',
  'sequences',
  'workflows',
  'actions',
  'deals',
  'activity',
  'ai',
  'integrations',
  'plugins',
]);

router.beforeEach((to) => {
  const firstSegment = to.path.split('/').filter(Boolean)[0];
  const selectedWorkspaceId = localStorage.getItem('crm-active-workspace');
  if (selectedWorkspaceId && firstSegment && legacyCrmPaths.has(firstSegment)) {
    return `/${selectedWorkspaceId}${to.fullPath}`;
  }
  if (!selectedWorkspaceId && firstSegment && legacyCrmPaths.has(firstSegment)) {
    return '/';
  }
  if (selectedWorkspaceId && to.path === '/') return `/${selectedWorkspaceId}`;
  return true;
});
