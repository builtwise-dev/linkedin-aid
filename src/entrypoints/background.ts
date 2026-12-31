import { onAuthStateChanged } from 'firebase/auth/web-extension';
import { browser } from 'wxt/browser';
import { MessageType } from '@/constants/message-types';
import {
  isSalesNavigatorCompanyUrl,
  isSalesNavigatorLeadUrl,
  isSalesNavigatorPeopleSearchUrl,
} from '@/helpers/url-helpers';
import { leadService } from '@/services/lead-service';
import { leadSearchService } from '@/services/lead-search-service';
import { companyService } from '@/services/company-service';
import { crmPageUpdateService } from '@/services/crm-page-update-service';
import { connectionRequestService } from '@/services/connection-request-service';
import { auth } from '@/utils/firebase';

export default defineBackground(() => {
  browser.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (tab.url) {
      leadService.setTabUrl(tabId, tab.url);
      leadSearchService.setTabUrl(tabId, tab.url);
      companyService.setTabUrl(tabId, tab.url);
    }

    if (changeInfo.url) crmPageUpdateService.handleTabUrl(tabId, changeInfo.url);

    if (changeInfo.status !== 'loading') return;
    if (!tab.url?.includes('linkedin.com/sales')) return;

    if (isSalesNavigatorLeadUrl(tab.url)) {
      browser.scripting.executeScript({
        target: { tabId },
        world: 'MAIN',
        injectImmediately: true,
        files: ['/handle-lead-profile.js'],
      });
    }

    if (isSalesNavigatorCompanyUrl(tab.url)) {
      browser.scripting.executeScript({
        target: { tabId },
        world: 'MAIN',
        injectImmediately: true,
        files: ['/handle-company-profile.js'],
      });
    }

    if (isSalesNavigatorPeopleSearchUrl(tab.url)) {
      browser.scripting.executeScript({
        target: { tabId },
        world: 'MAIN',
        injectImmediately: true,
        files: ['/handle-lead-search.js'],
      });
    }
  });

  browser.tabs.onRemoved.addListener((tabId) => crmPageUpdateService.handleTabRemoved(tabId));

  browser.runtime.onMessage.addListener((msg, sender) => {
    leadService.handleMessage(msg, sender);
    leadSearchService.handleMessage(msg, sender);
    companyService.handleMessage(msg, sender);
    connectionRequestService.handleMessage(msg, sender);
    crmPageUpdateService.handleMessage(msg, sender);
  });

  // Runs whenever the background script starts, and after signing in, so waiting updates are sent.
  onAuthStateChanged(auth, () => {
    void connectionRequestService.handleMessage({ type: MessageType.SYNC_CONNECTION_REQUESTS });
  });
});
