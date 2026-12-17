import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { hasWorkspaceAdminAccess, useCrmWorkspaces } from '@/composables/crm/useCrmWorkspaces';
import { getPreferredCrmWorkspaceId } from '@/entrypoints/crm/utils/workspace-preference';

/**
 * The workspace a settings page manages. Settings routes are not scoped to a
 * workspace, so the page picks one: `?workspace=` first, then the preferred
 * workspace, then the first one. The choice is kept in the URL.
 */
export function useCrmSettingsWorkspace() {
  const route = useRoute();
  const router = useRouter();
  const { workspaces, loading: workspacesLoading } = useCrmWorkspaces();
  const workspaceId = ref('');

  watch(
    workspaces,
    async (items) => {
      if (items.some((item) => item.id === workspaceId.value)) return;

      const requested =
        typeof route.query.workspace === 'string' ? route.query.workspace : undefined;
      workspaceId.value = (await getPreferredCrmWorkspaceId(items, requested)) ?? '';
    },
    { immediate: true },
  );

  watch(workspaceId, (id) => {
    if (id && route.query.workspace !== id)
      void router.replace({ query: { ...route.query, workspace: id } });
  });

  const workspace = computed(() => workspaces.value.find((item) => item.id === workspaceId.value));
  const canManage = computed(
    () => !!workspace.value && hasWorkspaceAdminAccess(workspace.value.role),
  );

  return { workspaces, workspacesLoading, workspaceId, workspace, canManage };
}
