import { createRouter, createWebHashHistory } from 'vue-router';
import { apolloClient } from '@/graphql/client';

const CrmHomePage = () => import('./pages/CrmHomePage.vue');
const CrmRecordsPage = () => import('./pages/CrmRecordsPage.vue');
const CrmActivityPage = () => import('./pages/CrmActivityPage.vue');
const CrmAiPage = () => import('./pages/CrmAiPage.vue');
const CrmActionsPage = () => import('./pages/CrmActionsPage.vue');
const CrmSignalsPage = () => import('./pages/CrmSignalsPage.vue');
const CrmIntegrationsPage = () => import('./pages/CrmIntegrationsPage.vue');
const CrmPluginsPage = () => import('./pages/CrmPluginsPage.vue');
const CrmPluginDetailPage = () => import('./pages/CrmPluginDetailPage.vue');
const CrmWorkspacePage = () => import('./pages/CrmWorkspacePage.vue');
const CrmTasksPage = () => import('./pages/CrmTasksPage.vue');
const CrmSegmentsPage = () => import('./pages/CrmSegmentsPage.vue');
const CrmInitiativesPage = () => import('./pages/CrmInitiativesPage.vue');
const CrmOrganizePage = () => import('./pages/CrmOrganizePage.vue');
const CrmTagsPage = () => import('./pages/CrmTagsPage.vue');
const CrmDealsPage = () => import('./pages/CrmDealsPage.vue');
const CrmWorkspaceEntryPage = () => import('./pages/CrmWorkspaceEntryPage.vue');

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/:workspaceId', name: 'crm-home', component: CrmHomePage, meta: { title: 'Home' } },
    {
      path: '/:workspaceId/people',
      name: 'crm-people',
      component: CrmRecordsPage,
      props: { kind: 'people' },
      meta: { title: 'People' },
    },
    {
      path: '/:workspaceId/companies',
      name: 'crm-companies',
      component: CrmRecordsPage,
      props: { kind: 'companies' },
      meta: { title: 'Companies' },
    },
    {
      path: '/:workspaceId/organize',
      component: CrmOrganizePage,
      children: [
        { path: '', redirect: (to: any) => `/${to.params.workspaceId}/organize/segments` },
        {
          path: 'segments',
          name: 'crm-segments',
          component: CrmSegmentsPage,
          props: { embedded: true },
          meta: { title: 'Segments' },
        },
        {
          path: 'initiatives',
          name: 'crm-initiatives',
          component: CrmInitiativesPage,
          props: { embedded: true },
          meta: { title: 'Initiatives' },
        },
        { path: 'tags', name: 'crm-tags', component: CrmTagsPage, meta: { title: 'Tags' } },
      ],
    },
    {
      path: '/:workspaceId/segments',
      redirect: (to: any) => `/${to.params.workspaceId}/organize/segments`,
    },
    {
      path: '/:workspaceId/initiatives',
      redirect: (to: any) => `/${to.params.workspaceId}/organize/initiatives`,
    },
    {
      path: '/:workspaceId/tags',
      redirect: (to: any) => `/${to.params.workspaceId}/organize/tags`,
    },
    {
      path: '/:workspaceId/tasks',
      name: 'crm-tasks',
      component: CrmTasksPage,
      meta: { title: 'Tasks' },
    },
    {
      path: '/:workspaceId/calendar',
      name: 'crm-calendar',
      component: CrmWorkspacePage,
      props: { section: 'Calendar' },
      meta: { title: 'Calendar' },
    },
    {
      path: '/:workspaceId/messaging',
      name: 'crm-messaging',
      component: CrmWorkspacePage,
      props: { section: 'Messaging' },
      meta: { title: 'Messaging' },
    },
    {
      path: '/:workspaceId/sequences',
      name: 'crm-sequences',
      component: CrmWorkspacePage,
      props: { section: 'Sequences' },
      meta: { title: 'Sequences' },
    },
    {
      path: '/:workspaceId/workflows',
      name: 'crm-workflows',
      component: CrmWorkspacePage,
      props: { section: 'Workflows' },
      meta: { title: 'Workflows' },
    },
    {
      path: '/:workspaceId/actions',
      name: 'crm-actions',
      component: CrmActionsPage,
      meta: { title: 'Actions' },
    },
    {
      path: '/:workspaceId/actions/signals',
      name: 'crm-action-signals',
      component: CrmSignalsPage,
      meta: { title: 'Signals' },
    },
    {
      path: '/:workspaceId/deals',
      name: 'crm-deals',
      component: CrmDealsPage,
      meta: { title: 'Deals' },
    },
    {
      path: '/:workspaceId/activity',
      name: 'crm-activity',
      component: CrmActivityPage,
      meta: { title: 'Activity' },
    },
    { path: '/:workspaceId/ai', name: 'crm-ai', component: CrmAiPage, meta: { title: 'AI' } },
    {
      path: '/:workspaceId/integrations',
      name: 'crm-integrations',
      component: CrmIntegrationsPage,
      meta: { title: 'Integrations' },
    },
    {
      path: '/:workspaceId/plugins',
      name: 'crm-plugins',
      component: CrmPluginsPage,
      meta: { title: 'Plugins' },
    },
    {
      path: '/:workspaceId/plugins/:id',
      name: 'crm-plugin-detail',
      component: CrmPluginDetailPage,
      props: true,
      meta: { title: 'Plugin' },
    },
    { path: '/:pathMatch(.*)*', component: CrmWorkspaceEntryPage },
  ],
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
