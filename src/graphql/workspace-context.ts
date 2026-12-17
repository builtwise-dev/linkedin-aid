/**
 * Apollo context that sends a request to one workspace. Pages outside a
 * workspace route, such as settings, pass the workspace they show; without it
 * the request falls back to the route's workspace.
 */
export function workspaceContext(workspaceId?: string | null) {
  return workspaceId ? { headers: { 'x-workspace-id': workspaceId } } : undefined;
}
