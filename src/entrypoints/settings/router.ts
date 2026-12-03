import { createRouter, createWebHashHistory } from 'vue-router';

// Root pages
const SettingsGeneralPage = () => import('@/entrypoints/settings/pages/SettingsGeneralPage.vue');
const SettingsCapturedDataPage = () =>
  import('@/entrypoints/settings/pages/captured-data/index.vue');
const CapturedDataPermanentPage = () =>
  import('@/entrypoints/settings/pages/captured-data/CapturedDataPermanentPage.vue');
const CapturedDataSessionsPage = () =>
  import('@/entrypoints/settings/pages/captured-data/CapturedDataSessionsPage.vue');
const SettingsTitlesPage = () => import('@/entrypoints/settings/pages/SettingsTitlesPage.vue');
const SettingsCopyPage = () => import('@/entrypoints/settings/pages/SettingsCopyPage.vue');
const SettingsCrmSyncPage = () => import('@/entrypoints/settings/pages/SettingsCrmSyncPage.vue');

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'settings-general', component: SettingsGeneralPage },
    {
      path: '/captured-data',
      redirect: { name: 'settings-captured-data-permanent' },
      component: SettingsCapturedDataPage,
      children: [
        {
          path: 'permanent',
          name: 'settings-captured-data-permanent',
          component: CapturedDataPermanentPage,
        },
        {
          path: 'sessions',
          name: 'settings-captured-data-sessions',
          component: CapturedDataSessionsPage,
        },
      ],
    },
    { path: '/titles', name: 'settings-titles', component: SettingsTitlesPage },
    { path: '/copy', name: 'settings-copy', component: SettingsCopyPage },
    { path: '/crm-data-sync', name: 'settings-crm-data-sync', component: SettingsCrmSyncPage },
  ],
});
