import type { CrmWorkspace } from '@/composables/crm/useCrmWorkspaces';
import { CRM_ACTIVE_WORKSPACE_KEY, CRM_TAB_WORKSPACE_KEY } from '@/constants/workspace';
import { storageService } from '@/services/storage-service';

/** Resolve CRM navigation in route, tab, popup preference, then available-workspace order. */
export async function getPreferredCrmWorkspaceId(
  workspaces: CrmWorkspace[],
  routeWorkspaceId?: string,
): Promise<string | undefined> {
  const local = await storageService.getLocal(CRM_ACTIVE_WORKSPACE_KEY);
  const candidates = [
    routeWorkspaceId,
    sessionStorage.getItem(CRM_TAB_WORKSPACE_KEY),
    local[CRM_ACTIVE_WORKSPACE_KEY],
  ];
  return (
    candidates.find((id) => workspaces.some((workspace) => workspace.id === id)) ||
    workspaces[0]?.id
  );
}

/** Remember the workspace selected in this CRM tab only. */
export function rememberCrmWorkspace(workspaceId: string): void {
  sessionStorage.setItem(CRM_TAB_WORKSPACE_KEY, workspaceId);
}
