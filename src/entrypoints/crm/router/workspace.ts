import { defineRoutes } from '@/helpers/router-helper';

const CrmWorkspaceView = () => import('../views/CrmWorkspaceView.vue');
const CrmHomePage = () => import('../pages/CrmHomePage.vue');
const CrmRecordsPage = () => import('../pages/CrmRecordsPage.vue');
const CrmActivityPage = () => import('../pages/CrmActivityPage.vue');
const CrmActionsPage = () => import('../pages/CrmActionsPage.vue');
const CrmSignalsPage = () => import('../pages/CrmSignalsPage.vue');
const CrmWorkspacePage = () => import('../pages/CrmWorkspacePage.vue');
const CrmTasksPage = () => import('../pages/CrmTasksPage.vue');
const CrmSegmentsPage = () => import('../pages/CrmSegmentsPage.vue');
const CrmInitiativesPage = () => import('../pages/CrmInitiativesPage.vue');
const CrmOrganizePage = () => import('../pages/CrmOrganizePage.vue');
const CrmTagsPage = () => import('../pages/CrmTagsPage.vue');
const CrmDealsPage = () => import('../pages/CrmDealsPage.vue');
const CrmWorkspaceEntryPage = () => import('../pages/CrmWorkspaceEntryPage.vue');

export const workspaceRoutes = defineRoutes([
  {
    path: '/:workspaceId',
    component: CrmWorkspaceView,
    children: [
      { path: '', name: 'crm-home', component: CrmHomePage, meta: { title: 'Home' } },
      {
        path: 'people',
        name: 'crm-people',
        component: CrmRecordsPage,
        props: { kind: 'people' },
        meta: { title: 'People' },
      },
      {
        path: 'companies',
        name: 'crm-companies',
        component: CrmRecordsPage,
        props: { kind: 'companies' },
        meta: { title: 'Companies' },
      },
      {
        path: 'organize',
        component: CrmOrganizePage,
        children: [
          { path: '', name: 'crm-organize', redirect: { name: 'crm-segments' } },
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
      { path: 'deals', name: 'crm-deals', component: CrmDealsPage, meta: { title: 'Deals' } },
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
