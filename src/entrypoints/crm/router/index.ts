import { createRouter, createWebHashHistory } from 'vue-router';
import { apolloClient } from '@/graphql/client';
import { rememberCrmWorkspace } from '@/entrypoints/crm/utils/workspace-preference';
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
    void apolloClient.resetStore().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      console.error('Failed to reset the CRM cache after switching workspaces.', error);
    });
  }

  if (typeof nextWorkspaceId === 'string') {
    void rememberCrmWorkspace(nextWorkspaceId);
  }
});
