import type { RouteRecordRaw } from 'vue-router';

const CrmSettingsView = () => import('../views/CrmSettingsView.vue');
const CrmSettingsGeneralPage = () => import('../pages/settings/CrmSettingsGeneralPage.vue');
const CrmWorkspaceSettingsPage = () => import('../pages/settings/CrmWorkspaceSettingsPage.vue');

export const settingsRoutes: RouteRecordRaw[] = [
  {
    path: '/settings',
    component: CrmSettingsView,
    children: [
      { path: '', redirect: '/settings/general' },
      {
        path: 'general',
        name: 'crm-settings-general',
        component: CrmSettingsGeneralPage,
        meta: { title: 'General' },
      },
      {
        path: 'workspace',
        name: 'crm-settings-workspace',
        component: CrmWorkspaceSettingsPage,
        meta: { title: 'Workspace' },
      },
    ],
  },
];
