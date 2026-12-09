import { createApp } from 'vue';
import { ref } from 'vue';
import { createPinia } from 'pinia';
import { apolloPlugin } from '@/plugins/apollo';
import { setDefaultHeadersResolver } from '@/graphql/request-context';
import { CRM_ACTIVE_WORKSPACE_KEY } from '@/constants/workspace';
import { storageService } from '@/services/storage-service';
import { popupWorkspaceIdKey } from './context/workspace-context';
import './style.css';
import App from './App.vue';

const popupWorkspaceId = ref<string | undefined>();

setDefaultHeadersResolver(() => {
  const workspaceId = popupWorkspaceId.value;
  return workspaceId ? { 'x-workspace-id': workspaceId } : undefined;
});

void storageService.getLocal(CRM_ACTIVE_WORKSPACE_KEY).then((local) => {
  popupWorkspaceId.value = local[CRM_ACTIVE_WORKSPACE_KEY];

  createApp(App)
    .use(createPinia())
    .use(apolloPlugin)
    .provide(popupWorkspaceIdKey, popupWorkspaceId)
    .mount('#app');
});
