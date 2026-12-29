import { createRouter, createWebHashHistory } from 'vue-router';

// Root pages
const SettingsGeneralPage = () => import('@/entrypoints/settings/pages/SettingsGeneralPage.vue');
const SettingsCapturedDataPage = () =>
  import('@/entrypoints/settings/pages/SettingsCapturedDataPage.vue');
const CapturedDataLeadsPage = () =>
  import('@/entrypoints/settings/pages/captured-data/CapturedDataLeadsPage.vue');
const CapturedDataCompaniesPage = () =>
  import('@/entrypoints/settings/pages/captured-data/CapturedDataCompaniesPage.vue');
const CapturedDataSearchSessionsPage = () =>
  import('@/entrypoints/settings/pages/captured-data/CapturedDataSearchSessionsPage.vue');
const CapturedDataConnectionRequestsPage = () =>
  import('@/entrypoints/settings/pages/captured-data/CapturedDataConnectionRequestsPage.vue');
const SettingsCopyPage = () => import('@/entrypoints/settings/pages/SettingsCopyPage.vue');
const SettingsCrmSyncPage = () => import('@/entrypoints/settings/pages/SettingsCrmSyncPage.vue');

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'settings-general', component: SettingsGeneralPage },
    {
      path: '/captured-data',
      name: 'settings-captured-data',
      redirect: { name: 'settings-captured-data-leads' },
      component: SettingsCapturedDataPage,
      children: [
        {
          path: 'leads',
          name: 'settings-captured-data-leads',
          component: CapturedDataLeadsPage,
        },
        {
          path: 'companies',
          name: 'settings-captured-data-companies',
          component: CapturedDataCompaniesPage,
        },
        {
          path: 'search-sessions',
          name: 'settings-captured-data-search-sessions',
          component: CapturedDataSearchSessionsPage,
        },
        {
          path: 'connection-requests',
          name: 'settings-captured-data-connection-requests',
          component: CapturedDataConnectionRequestsPage,
        },
      ],
    },
    { path: '/copy', name: 'settings-copy', component: SettingsCopyPage },
    { path: '/crm-data-sync', name: 'settings-crm-data-sync', component: SettingsCrmSyncPage },
  ],
});
