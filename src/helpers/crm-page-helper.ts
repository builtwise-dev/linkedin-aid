import { browser } from 'wxt/browser';
import { MessageType } from '@/constants/message-types';

/** Has the open LinkedIn page compared again after the popup changed its CRM record. */
export function notifyCrmRecordChanged() {
  browser.runtime.sendMessage({ type: MessageType.CRM_RECORD_CHANGED }).catch(() => undefined);
}
