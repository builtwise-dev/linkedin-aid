import { browser } from 'wxt/browser';
import { CRM_UPDATE_SETTINGS_KEY, DEFAULT_CRM_UPDATE_SETTINGS } from '@/constants/crm-update';
import { MessageType } from '@/constants/message-types';
import { storageService } from '@/services/storage-service';
import type { CrmPageNotice, CrmUpdateSettings } from '@/types/crm/page-notice';

/** LinkedIn's blue. */
const BADGE_COLOR = '#0a66c2';

export async function getCrmUpdateSettings(): Promise<CrmUpdateSettings> {
  const local = await storageService.getLocal(CRM_UPDATE_SETTINGS_KEY);
  return { ...DEFAULT_CRM_UPDATE_SETTINGS, ...local[CRM_UPDATE_SETTINGS_KEY] };
}

/** Tabs may be closed or opened before the extension was updated, which is no failure. */
async function sendToTab(tabId: number, message: object) {
  await browser.tabs.sendMessage(tabId, message).catch(() => undefined);
}

export const showPageNotice = (tabId: number, notice: CrmPageNotice) =>
  sendToTab(tabId, { type: MessageType.CRM_NOTICE_SHOW, notice });

export const clearPageNotice = (tabId: number) =>
  sendToTab(tabId, { type: MessageType.CRM_NOTICE_CLEAR });

/** Shows a number on the extension icon while the tab is open; 0 removes it. */
export async function setTabBadge(tabId: number, count: number) {
  // Firefox builds use the older name.
  const action = browser.action ?? browser.browserAction;

  try {
    await action.setBadgeText({ tabId, text: count ? String(count) : '' });
    if (count) await action.setBadgeBackgroundColor({ tabId, color: BADGE_COLOR });
  } catch {
    // The tab was closed meanwhile.
  }
}
