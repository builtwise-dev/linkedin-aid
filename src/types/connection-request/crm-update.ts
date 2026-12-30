/** Which connection requests change the status of people in the CRM. */
export interface ConnectionRequestCrmSettings {
  onSent: boolean;
  onAccepted: boolean;
}

/** The change a request makes to its person in the CRM. */
export interface ConnectionRequestCrmUpdate {
  status: 'connection_requested' | 'connected';
  /** `waiting` updates are tried again; `skipped` ones had nothing to change. */
  state: 'waiting' | 'saved' | 'skipped';
  /** Why the update waits or was skipped. */
  reason?: string;
  /** Workspace chosen when the request was captured, so a later choice does not redirect it. */
  workspaceId?: string;
  /** The person accepted before "Request sent" reached the CRM. */
  replacesSentUpdate?: boolean;
  /** Asked for in the CRM, so it does not depend on the switches. */
  isApproved?: boolean;
}
