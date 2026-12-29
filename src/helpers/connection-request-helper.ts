import { BASE_URL } from '@/constants/urls';
import { memberIdFromUrn } from '@/helpers/crm-person-helper';
import { trimmedText } from '@/helpers/text-helper';
import { getMemberIdFromProfileId, getProfileIdFromUrn } from '@/helpers/urn';
import type {
  CapturedConnectionRequest,
  ConnectionRequest,
} from '@/types/connection-request/connection-request';

const textOf = (value: unknown) => (typeof value === 'string' ? trimmedText(value) : undefined);

/** Finds the invitee's profile wherever LinkedIn puts it in the answer. */
function findProfile(value: unknown, urn: string): Record<string, unknown> | undefined {
  if (!value || typeof value !== 'object') return undefined;

  const record = value as Record<string, unknown>;
  if (record.entityUrn === urn && record.firstName) return record;

  for (const child of Object.values(record)) {
    const profile = findProfile(child, urn);
    if (profile) return profile;
  }

  return undefined;
}

/**
 * Builds the stored request. The person comes only from the request and its answer, never from
 * the open page, as a profile page also offers to connect with other people.
 */
export function createConnectionRequest(
  { payload, response }: CapturedConnectionRequest,
  sentAt: number,
): ConnectionRequest | undefined {
  const inviteeUrn = payload.invitee?.inviteeUnion?.memberProfile;
  const profileId = getProfileIdFromUrn(inviteeUrn);
  if (!inviteeUrn || !profileId) return undefined;

  const profile = findProfile(response, inviteeUrn);
  const publicIdentifier = textOf(profile?.publicIdentifier);

  return {
    id: `${inviteeUrn}:${sentAt}`,
    inviteeUrn,
    memberId: memberIdFromUrn(textOf(profile?.objectUrn)) ?? getMemberIdFromProfileId(profileId),
    profileUrl: `${BASE_URL}/in/${publicIdentifier ? encodeURIComponent(publicIdentifier) : profileId}`,
    name: textOf([profile?.firstName, profile?.lastName].filter(Boolean).join(' ')),
    headline: textOf(profile?.headline),
    note: textOf(payload.customMessage),
    status: 'pending',
    sentAt,
  };
}
