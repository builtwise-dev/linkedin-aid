import type { OptionalDeepReadonly } from '@/types/common';
import type { ConnectionRequestCrmUpdate } from '@/types/connection-request/crm-update';
import type { Lead } from '@/types/linkedin/lead/lead';

export type ConnectionRequestStatus = 'pending' | 'accepted';

/** A connection request the user sent, kept until they remove it. */
export interface ConnectionRequest {
  id: string;
  /** `urn:li:fsd_profile:ACoAA…`, the profile on regular LinkedIn. */
  inviteeUrn: string;
  /** Numeric member ID, which Sales Navigator leads have too. */
  memberId?: string;
  profileUrl: string;
  name?: string;
  headline?: string;
  note?: string;
  status: ConnectionRequestStatus;
  sentAt: number;
  acceptedAt?: number;
  /** Missing when the switch for it was off. */
  crm?: ConnectionRequestCrmUpdate;
}

/** A request with what the captured lead adds to it. */
export interface LinkedConnectionRequest extends ConnectionRequest {
  lead?: OptionalDeepReadonly<Lead>;
  leadName?: string;
  jobTitle?: string;
  companyName?: string;
}

/** What LinkedIn's page sent, with its answer. */
export interface CapturedConnectionRequest {
  payload: {
    invitee?: { inviteeUnion?: { memberProfile?: string } };
    customMessage?: string;
  };
  response: unknown;
}
