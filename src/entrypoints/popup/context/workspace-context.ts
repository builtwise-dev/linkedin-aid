import type { InjectionKey, Ref } from 'vue';

export const popupWorkspaceIdKey: InjectionKey<Ref<string | undefined>> =
  Symbol('popupWorkspaceId');
