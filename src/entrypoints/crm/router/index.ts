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
