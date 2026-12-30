import type { ConnectionRequestCrmSettings } from '@/types/connection-request/crm-update';

/** Local storage key of the switches on the CRM Data Sync page. */
export const CONNECTION_REQUEST_CRM_SETTINGS_KEY = 'connection-request-crm-settings';

/** Off until the user turns them on, as they send data to the CRM. */
export const DEFAULT_CONNECTION_REQUEST_CRM_SETTINGS: ConnectionRequestCrmSettings = {
  onSent: false,
  onAccepted: false,
};
