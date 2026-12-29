import { createRouter, createWebHashHistory } from 'vue-router';

// Root pages
const SettingsGeneralPage = () => import('@/entrypoints/settings/pages/SettingsGeneralPage.vue');
const SettingsCapturedDataPage = () =>
  import('@/entrypoints/settings/pages/SettingsCapturedDataPage.vue');
const SettingsCopyPage = () => import('@/entrypoints/settings/pages/SettingsCopyPage.vue');
const SettingsCrmSyncPage = () => import('@/entrypoints/settings/pages/SettingsCrmSyncPage.vue');

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'settings-general', component: SettingsGeneralPage },
    {
      path: '/captured-data',
      name: 'settings-captured-data',
      component: SettingsCapturedDataPage,
    },
    // Keeps old links working.
    { path: '/captured-data/permanent', redirect: { name: 'settings-captured-data' } },
    { path: '/copy', name: 'settings-copy', component: SettingsCopyPage },
    { path: '/crm-data-sync', name: 'settings-crm-data-sync', component: SettingsCrmSyncPage },
  ],
});
