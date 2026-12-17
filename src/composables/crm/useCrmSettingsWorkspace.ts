import { computed, ref, watch } from 'vue';
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router';
import { hasWorkspaceAdminAccess, useCrmWorkspaces } from '@/composables/crm/useCrmWorkspaces';
import { getPreferredCrmWorkspaceId } from '@/entrypoints/crm/utils/workspace-preference';

/** Settings routes nested under `/settings/workspaces/:workspaceId`. */
const WORKSPACE_SETTINGS_ROUTES = [
  'crm-settings-workspace-overview',
  'crm-settings-workspace-members',
  'crm-settings-objects',
  'crm-settings-tags',
] as const;

export type CrmWorkspaceSettingsRouteName = (typeof WORKSPACE_SETTINGS_ROUTES)[number];

/** Builds a link to a workspace settings page, or to invitations when there is no workspace. */
export function toWorkspaceSettingsRoute(
  workspaceId: string | undefined,
  name: CrmWorkspaceSettingsRouteName,
): RouteLocationRaw {
  return workspaceId
    ? { name, params: { workspaceId } }
    : { name: 'crm-settings-workspace-invitations' };
}

/**
 * The workspace that a settings page manages. Workspace settings live under
 * `/settings/workspaces/:workspaceId`, so the workspace always comes from the path; pages
 * outside it manage no workspace.
 */
export function useCrmSettingsWorkspace() {
  const route = useRoute();
  const router = useRouter();
  const { workspaces, workspacesLoading } = useCrmWorkspaces();

  const workspaceId = computed(() =>
    typeof route.params.workspaceId === 'string' ? route.params.workspaceId : '',
  );

  const workspace = computed(() => workspaces.value.find((item) => item.id === workspaceId.value));

  const canManage = computed(
    () => !!workspace.value && hasWorkspaceAdminAccess(workspace.value.role),
  );

  /** Switches workspace and stays on the same workspace settings page. */
  const selectWorkspace = (id: string) => {
    const name = WORKSPACE_SETTINGS_ROUTES.includes(route.name as CrmWorkspaceSettingsRouteName)
      ? (route.name as CrmWorkspaceSettingsRouteName)
      : 'crm-settings-workspace-overview';

    return router.push(toWorkspaceSettingsRoute(id, name));
  };

  /** Where to go once the current workspace is deleted or left: another workspace, if any. */
  const routeAfterLeaving = computed(() =>
    toWorkspaceSettingsRoute(
      workspaces.value.find((item) => item.id !== workspaceId.value)?.id,
      'crm-settings-workspace-overview',
    ),
  );

  return {
    workspaces,
    workspacesLoading,
    workspaceId,
    workspace,
    canManage,
    selectWorkspace,
    routeAfterLeaving,
  };
}

/** The workspace this CRM tab uses outside settings, e.g. for "Back to CRM". */
export function usePreferredCrmWorkspaceId() {
  const { workspaces } = useCrmWorkspaces();
  const preferredWorkspaceId = ref('');

  watch(
    workspaces,
    async (items) => {
      preferredWorkspaceId.value = (await getPreferredCrmWorkspaceId(items)) ?? '';
    },
    { immediate: true },
  );

  return preferredWorkspaceId;
}
