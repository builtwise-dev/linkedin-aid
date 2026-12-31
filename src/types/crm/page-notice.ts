import type { CrmChange } from '@/helpers/crm-changes-helper';

/** `ask` compares the open lead or company with the CRM and offers to update it. */
export type CrmUpdateMode = 'off' | 'ask';

/** How LinkedIn pages tell about updates of CRM records. */
export interface CrmUpdateSettings {
  mode: CrmUpdateMode;
  /** The number of changes on the extension icon. */
  showBadge: boolean;
  /** A message on the page when the CRM record differs. */
  notifyAvailable: boolean;
  /** A message on the page when a connection request changed the CRM. */
  notifyConnection: boolean;
}

/** The lead or company that a Sales Navigator page shows. */
export interface LinkedInRecord {
  type: 'person' | 'company';
  /** Sales Navigator ID, which the page address has too. */
  id: string;
}

/** An update as the member saw it when they agreed to it. */
export interface CrmPageUpdate {
  record: LinkedInRecord;
  workspaceId: string;
  recordId: string;
  name: string;
  /** What `changeSignature` gives for each change. */
  signatures: string[];
}

export type CrmNoticeChange = Pick<CrmChange, 'label' | 'from' | 'to'>;

/** A message about the CRM on a LinkedIn page. A new one takes the place of its slot. */
export interface CrmPageNotice {
  slot: 'record' | 'connection';
  state: 'checking' | 'available' | 'updating' | 'updated' | 'failed';
  title: string;
  text?: string;
  changes?: CrmNoticeChange[];
  /** Lets the member update the record, or try again after a failure. */
  update?: CrmPageUpdate;
  /** The member has to look at the values first, so trying again is not offered. */
  needsComparison?: boolean;
}
