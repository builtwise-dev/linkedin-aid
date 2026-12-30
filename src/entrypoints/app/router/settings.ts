import { defineRoutes } from '@/helpers/router-helper';

const CrmSettingsView = () => import('../views/CrmSettingsView.vue');
const CrmSettingsGeneralPage = () => import('../pages/settings/CrmSettingsGeneralPage.vue');
const CrmSettingsProfilePage = () => import('../pages/settings/CrmSettingsProfilePage.vue');
const CrmSettingsSubscriptionPage = () =>
  import('../pages/settings/CrmSettingsSubscriptionPage.vue');
const CrmWorkspaceSettingsPage = () => import('../pages/settings/CrmWorkspaceSettingsPage.vue');
const CrmWorkspaceMembersPage = () => import('../pages/settings/CrmWorkspaceMembersPage.vue');
const CrmWorkspaceInvitationsPage = () =>
  import('../pages/settings/CrmWorkspaceInvitationsPage.vue');
const CrmAiPage = () => import('../pages/settings/CrmSettingsAiPage.vue');
const CrmIntegrationsPage = () => import('../pages/settings/CrmSettingsIntegrationsPage.vue');
const CrmObjectsPage = () => import('../pages/settings/CrmSettingsObjectsPage.vue');
const CrmTagsPage = () => import('../pages/settings/CrmSettingsTagsPage.vue');
const CrmPluginsPage = () => import('../pages/settings/CrmSettingsPluginsPage.vue');
const CrmPluginDetailPage = () => import('../pages/settings/CrmSettingsPluginDetailPage.vue');
const CapturedDataPage = () => import('../pages/settings/captured-data/CapturedDataPage.vue');
const CapturedDataLeadsPage = () =>
  import('../pages/settings/captured-data/CapturedDataLeadsPage.vue');
const CapturedDataCompaniesPage = () =>
  import('../pages/settings/captured-data/CapturedDataCompaniesPage.vue');
const CapturedDataSearchSessionsPage = () =>
  import('../pages/settings/captured-data/CapturedDataSearchSessionsPage.vue');
const CapturedDataConnectionRequestsPage = () =>
  import('../pages/settings/captured-data/CapturedDataConnectionRequestsPage.vue');
const CrmCopyPage = () => import('../pages/settings/CrmSettingsCopyPage.vue');
const CrmDataSyncPage = () => import('../pages/settings/CrmSettingsCrmSyncPage.vue');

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
        path: 'invitations',
        name: 'crm-settings-workspace-invitations',
        component: CrmWorkspaceInvitationsPage,
        meta: { title: 'Invitations' },
      },
      // Workspaces are listed in the settings navigation, so there is no list page.
      { path: 'workspaces', redirect: { name: 'crm-settings-workspace-invitations' } },
      {
        // Pages that configure one workspace. The workspace is chosen in the settings
        // navigation and kept in the path, so every page below shares the same selection.
        path: 'workspaces/:workspaceId',
        children: [
          { path: '', redirect: { name: 'crm-settings-workspace-overview' } },
          {
            path: 'overview',
            name: 'crm-settings-workspace-overview',
            component: CrmWorkspaceSettingsPage,
            meta: { title: 'Workspace overview' },
          },
          {
            path: 'members',
            name: 'crm-settings-workspace-members',
            component: CrmWorkspaceMembersPage,
            meta: { title: 'Members' },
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
      // What this browser captured from LinkedIn; it belongs to no workspace.
      {
        path: 'captured-data',
        component: CapturedDataPage,
        children: [
          { path: '', redirect: { name: 'captured-data-leads' } },
          {
            path: 'leads',
            name: 'captured-data-leads',
            component: CapturedDataLeadsPage,
            meta: { title: 'Leads' },
          },
          {
            path: 'companies',
            name: 'captured-data-companies',
            component: CapturedDataCompaniesPage,
            meta: { title: 'Companies' },
          },
          {
            path: 'search-sessions',
            name: 'captured-data-search-sessions',
            component: CapturedDataSearchSessionsPage,
            meta: { title: 'Search sessions' },
          },
          {
            path: 'connection-requests',
            name: 'captured-data-connection-requests',
            component: CapturedDataConnectionRequestsPage,
            meta: { title: 'Connection requests' },
          },
        ],
      },
      {
        path: 'tools/copy',
        name: 'crm-settings-copy',
        component: CrmCopyPage,
        meta: { title: 'Copy' },
      },
      {
        path: 'tools/crm-sync',
        name: 'crm-settings-crm-sync',
        component: CrmDataSyncPage,
        meta: { title: 'CRM Data Sync' },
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
    ],
  },
]);
