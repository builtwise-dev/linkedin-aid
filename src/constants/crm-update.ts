import type { CrmUpdateSettings } from '@/types/crm/page-notice';

/** Local storage key of the update settings on the CRM Data Sync page. */
export const CRM_UPDATE_SETTINGS_KEY = 'crm-update-settings';

export const DEFAULT_CRM_UPDATE_SETTINGS: CrmUpdateSettings = {
  mode: 'ask',
  showBadge: true,
  notifyAvailable: true,
  notifyConnection: true,
};
