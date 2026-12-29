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
}

/** What LinkedIn's page sent, with its answer. */
export interface CapturedConnectionRequest {
  payload: {
    invitee?: { inviteeUnion?: { memberProfile?: string } };
    customMessage?: string;
  };
  response: unknown;
}
