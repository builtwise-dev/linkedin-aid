import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { apolloPlugin } from '@/plugins/apollo';
import { setDefaultHeadersResolver } from '@/graphql/request-context';
import { CRM_ACTIVE_WORKSPACE_KEY } from '@/constants/workspace';
import { storageService } from '@/services/storage-service';
import './style.css';
import App from './App.vue';

let popupWorkspaceId: string | undefined;

setDefaultHeadersResolver(() => {
  const workspaceId = popupWorkspaceId;
  return workspaceId ? { 'x-workspace-id': workspaceId } : undefined;
});

void storageService.getLocal(CRM_ACTIVE_WORKSPACE_KEY).then((local) => {
  popupWorkspaceId = local[CRM_ACTIVE_WORKSPACE_KEY];

  createApp(App)
    .use(createPinia())
    .use(apolloPlugin)
    .mount('#app');
});
