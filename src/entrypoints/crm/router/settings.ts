import { defineRoutes } from '@/helpers/router-helper';

const CrmSettingsView = () => import('../views/CrmSettingsView.vue');
const CrmSettingsGeneralPage = () => import('../pages/settings/CrmSettingsGeneralPage.vue');
const CrmSettingsProfilePage = () => import('../pages/settings/CrmSettingsProfilePage.vue');
const CrmSettingsSubscriptionPage = () =>
  import('../pages/settings/CrmSettingsSubscriptionPage.vue');
const CrmWorkspacesSettingsPage = () => import('../pages/settings/CrmWorkspacesSettingsPage.vue');
const CrmWorkspaceSettingsPage = () => import('../pages/settings/CrmWorkspaceSettingsPage.vue');
const CrmWorkspaceInvitationsPage = () =>
  import('../pages/settings/CrmWorkspaceInvitationsPage.vue');
const CrmWorkspaceSettingsWelcomePage = () =>
  import('../pages/settings/CrmWorkspaceSettingsWelcomePage.vue');
const CrmAiPage = () => import('../pages/settings/CrmSettingsAiPage.vue');
const CrmIntegrationsPage = () => import('../pages/settings/CrmSettingsIntegrationsPage.vue');
const CrmObjectsPage = () => import('../pages/settings/CrmSettingsObjectsPage.vue');
const CrmTagsPage = () => import('../pages/settings/CrmSettingsTagsPage.vue');
const CrmPluginsPage = () => import('../pages/settings/CrmSettingsPluginsPage.vue');
const CrmPluginDetailPage = () => import('../pages/settings/CrmSettingsPluginDetailPage.vue');

export const settingsRoutes = defineRoutes([
  {
    path: '/settings',
    component: CrmSettingsView,
    children: [
      { path: '', redirect: { name: 'crm-settings-general' } },
      {
        path: 'general',
        name: 'crm-settings-general',
        component: CrmSettingsGeneralPage,
        meta: { title: 'General' },
      },
      {
        path: 'profile',
        name: 'crm-settings-profile',
        component: CrmSettingsProfilePage,
        meta: { title: 'Profile' },
      },
      {
        path: 'subscription',
        name: 'crm-settings-subscription',
        component: CrmSettingsSubscriptionPage,
        meta: { title: 'Subscription' },
      },
      {
        path: 'workspaces',
        component: CrmWorkspacesSettingsPage,
        children: [
          {
            path: '',
            name: 'crm-settings-workspaces',
            component: CrmWorkspaceSettingsWelcomePage,
            meta: { title: 'Workspaces' },
          },
          {
            path: 'invitations',
            name: 'crm-settings-workspace-invitations',
            component: CrmWorkspaceInvitationsPage,
            meta: { title: 'Pending invitations' },
          },
          {
            path: ':id',
            name: 'crm-settings-workspace-detail',
            component: CrmWorkspaceSettingsPage,
            meta: { title: 'Workspace' },
          },
        ],
      },
      {
        path: 'tools/ai',
        name: 'crm-settings-ai',
        component: CrmAiPage,
        meta: { title: 'AI' },
      },
      {
        path: 'tools/plugins',
        name: 'crm-settings-plugins',
        component: CrmPluginsPage,
        meta: { title: 'Plugins' },
      },
      {
        path: 'tools/plugins/:id',
        name: 'crm-settings-plugin-detail',
        component: CrmPluginDetailPage,
        props: true,
        meta: { title: 'Plugin' },
      },
      {
        path: 'tools/integrations',
        name: 'crm-settings-integrations',
        component: CrmIntegrationsPage,
        meta: { title: 'Integrations' },
      },
      {
        path: 'objects',
        name: 'crm-settings-objects',
        component: CrmObjectsPage,
        meta: { title: 'Objects and fields' },
      },
      {
        path: 'tags',
        name: 'crm-settings-tags',
        component: CrmTagsPage,
        meta: { title: 'Tags' },
      },
    ],
  },
]);
