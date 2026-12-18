import { defineRoutes } from '@/helpers/router-helper';

const CrmWorkspaceView = () => import('../views/CrmWorkspaceView.vue');
const CrmHomePage = () => import('../pages/CrmHomePage.vue');
const CrmPeoplePage = () => import('../pages/CrmPeoplePage.vue');
const CrmCompaniesPage = () => import('../pages/CrmCompaniesPage.vue');
const CrmActivityPage = () => import('../pages/CrmActivityPage.vue');
const CrmActionsPage = () => import('../pages/CrmActionsPage.vue');
const CrmSignalsPage = () => import('../pages/CrmSignalsPage.vue');
const CrmWorkspacePage = () => import('../pages/CrmWorkspacePage.vue');
const CrmTasksPage = () => import('../pages/CrmTasksPage.vue');
const CrmDealsPage = () => import('../pages/CrmDealsPage.vue');
const CrmWorkspaceEntryPage = () => import('../pages/CrmWorkspaceEntryPage.vue');

export const workspaceRoutes = defineRoutes([
  {
    path: '/:workspaceId',
    component: CrmWorkspaceView,
    children: [
      { path: '', name: 'crm-home', component: CrmHomePage, meta: { title: 'Home' } },
      {
        // Saved views have their own address; the list keeps its route, so links to
        // 'crm-people' stay active while one of its views is open.
        path: 'people',
        children: [
          {
            path: '',
            name: 'crm-people',
            component: CrmPeoplePage,
            meta: { title: 'People' },
          },
          {
            path: 'views/:viewId',
            name: 'crm-people-view',
            component: CrmPeoplePage,
            meta: { title: 'People' },
          },
        ],
      },
      {
        // Saved views have their own address; the list keeps its route, so links to
        // 'crm-companies' stay active while one of its views is open.
        path: 'companies',
        children: [
          {
            path: '',
            name: 'crm-companies',
            component: CrmCompaniesPage,
            meta: { title: 'Companies' },
          },
          {
            path: 'views/:viewId',
            name: 'crm-companies-view',
            component: CrmCompaniesPage,
            meta: { title: 'Companies' },
          },
        ],
      },
      {
        path: 'tasks',
        name: 'crm-tasks',
        component: CrmTasksPage,
        meta: { title: 'Tasks' },
      },
      {
        path: 'calendar',
        name: 'crm-calendar',
        component: CrmWorkspacePage,
        props: { section: 'Calendar' },
        meta: { title: 'Calendar' },
      },
      {
        path: 'meetings',
        name: 'crm-meetings',
        component: CrmWorkspacePage,
        props: { section: 'Meetings' },
        meta: { title: 'Meetings' },
      },
      {
        path: 'messaging',
        name: 'crm-messaging',
        component: CrmWorkspacePage,
        props: { section: 'Messaging' },
        meta: { title: 'Messaging' },
      },
      {
        path: 'sequences',
        name: 'crm-sequences',
        component: CrmWorkspacePage,
        props: { section: 'Sequences' },
        meta: { title: 'Sequences' },
      },
      {
        path: 'workflows',
        name: 'crm-workflows',
        component: CrmWorkspacePage,
        props: { section: 'Workflows' },
        meta: { title: 'Workflows' },
      },
      {
        path: 'actions',
        name: 'crm-actions',
        component: CrmActionsPage,
        meta: { title: 'Actions' },
      },
      {
        path: 'actions/signals',
        name: 'crm-action-signals',
        component: CrmSignalsPage,
        meta: { title: 'Signals' },
      },
      {
        // Saved views have their own address; the list keeps its route, so links to
        // 'crm-deals' stay active while one of its views is open.
        path: 'deals',
        children: [
          {
            path: '',
            name: 'crm-deals',
            component: CrmDealsPage,
            meta: { title: 'Deals' },
          },
          {
            path: 'views/:viewId',
            name: 'crm-deals-view',
            component: CrmDealsPage,
            meta: { title: 'Deals' },
          },
        ],
      },
      {
        path: 'activity',
        name: 'crm-activity',
        component: CrmActivityPage,
        meta: { title: 'Activity' },
      },
    ],
  },
  { path: '/:pathMatch(.*)*', name: 'crm-entry', component: CrmWorkspaceEntryPage },
]);
