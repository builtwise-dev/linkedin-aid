import { createApp, ref } from 'vue';
import { createPinia } from 'pinia';
import { browser } from 'wxt/browser';
import { apolloPlugin } from '@/plugins/apollo';
import { setDefaultHeadersResolver } from '@/graphql/request-context';
import { CRM_ACTIVE_WORKSPACE_KEY } from '@/constants/workspace';
import { storageService } from '@/services/storage-service';
import { useDataStore } from '@/store/data-store';
import { popupWorkspaceIdKey } from './context/workspace-context';
import './style.css';
import App from './App.vue';

const popupWorkspaceId = ref<string | undefined>();

setDefaultHeadersResolver(() => {
  const workspaceId = popupWorkspaceId.value;
  return workspaceId ? { 'x-workspace-id': workspaceId } : undefined;
});

const loadWorkspaceId = async () => {
  const local = await storageService.getLocal(CRM_ACTIVE_WORKSPACE_KEY);
  popupWorkspaceId.value = local[CRM_ACTIVE_WORKSPACE_KEY];
};

const getActiveTabUrl = async () => {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  return tab?.url ?? '';
};

const logStartupError = (error: unknown) => {
  console.error('Failed to load popup data.', error);
};

/** Mounts once there is something to show; index.html has a placeholder until then. */
async function startPopup() {
  const pinia = createPinia();

  const [tabUrl] = await Promise.all([
    getActiveTabUrl().catch((error: unknown) => {
      logStartupError(error);
      return '';
    }),
    loadWorkspaceId().catch(logStartupError),
    useDataStore(pinia).loadData().catch(logStartupError),
  ]);

  createApp(App, { tabUrl })
    .use(pinia)
    .use(apolloPlugin)
    .provide(popupWorkspaceIdKey, popupWorkspaceId)
    .mount('#app');
}

void startPopup();
