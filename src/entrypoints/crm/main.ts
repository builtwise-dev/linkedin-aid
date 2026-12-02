import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { apolloPlugin } from '@/plugins/apollo';
import { setDefaultHeadersResolver } from '@/graphql/request-context';
import { vuetify } from '@/plugins/vuetify';
import { router } from './router';
import App from './App.vue';

setDefaultHeadersResolver(() => {
  const workspaceId = router.currentRoute.value.params.workspaceId;
  return typeof workspaceId === 'string' ? { 'x-workspace-id': workspaceId } : undefined;
});

createApp(App)
  .use(createPinia())
  .use(apolloPlugin)
  .use(router)
  .use(vuetify)
  .mount('#app');
