import { getLeadAvatarUrl } from '@/helpers/lead-helper';
import type { Lead } from '@/types/linkedin/lead/lead';
import type { OptionalDeepReadonly } from '@/types/common';

type ReadonlyLead = OptionalDeepReadonly<Lead>;
import type {
  SaveCrmPersonEducationInput,
  SaveCrmPersonInput,
  SaveCrmPersonPositionInput,
} from '@/composables/crm/useCrmPeople';

/** Stable identifiers of a LinkedIn member; none of them change over time. */
export interface LinkedInPersonIds {
  /** Numeric member ID from `urn:li:member:<id>`. */
  linkedinMemberId?: string;
  /** Sales Navigator profile ID (`ACwAA…`). */
  salesNavigatorId?: string;
}

/** `urn:li:member:302931919` → `302931919`. */
export function memberIdFromUrn(urn?: string | null) {
  return urn?.match(/^urn:li:member:(\d+)$/)?.[1];
}

/**
 * `urn:li:fs_salesProfile:(ACwAA…,NAME_SEARCH,Aq3n)` → `ACwAA…`. The other
 * parts describe how the profile was opened and change between visits.
 */
export function salesNavigatorIdFromUrn(urn?: string | null) {
  return urn?.match(/^urn:li:fs_salesProfile:\(?(AC[A-Za-z0-9_-]+)/)?.[1];
}

/** `urn:li:fs_salesCompany:3766769` → `urn:li:organization:3766769`. */
export function organizationUrnFromSalesUrn(urn?: string | null) {
  const id = urn?.match(/^urn:li:(?:fs_salesCompany|organization|company):(\d+)$/)?.[1];
  return id ? `urn:li:organization:${id}` : undefined;
}

/** `https://www.linkedin.com/in/neal-sarraf` → `neal-sarraf`. */
export function publicIdentifierFromUrl(url?: string | null) {
  const match = url?.match(/linkedin\.com\/in\/([^/?#]+)/i)?.[1];
  if (!match) return undefined;

  try {
    return decodeURIComponent(match);
  } catch {
    return match;
  }
}

export function getLeadPersonIds(lead: ReadonlyLead): LinkedInPersonIds {
  return {
    linkedinMemberId:
      memberIdFromUrn(lead.main?.objectUrn) ?? memberIdFromUrn(lead.searchResult?.objectUrn),
    salesNavigatorId:
      salesNavigatorIdFromUrn(lead.main?.entityUrn) ??
      salesNavigatorIdFromUrn(lead.extra?.entityUrn) ??
      salesNavigatorIdFromUrn(lead.entityUrn),
  };
}

const webUrl = (value?: string | null) =>
  value && /^https?:\/\//i.test(value) ? value : undefined;

const text = (value?: string | null) => value?.trim() || undefined;

const uniqueTexts = (values: ReadonlyArray<string | null | undefined>) => [
  ...new Set(values.map((value) => value?.trim()).filter((value): value is string => !!value)),
];

function leadPositions(lead: ReadonlyLead): SaveCrmPersonPositionInput[] | undefined {
  const positions = lead.main?.positions;
  if (!positions) return undefined;

  return positions
    .filter((position) => position.posId !== undefined && position.posId !== null)
    .map((position) => ({
      linkedinPositionId: String(position.posId),
      title: text(position.title),
      companyName: text(position.companyName),
      companyLinkedinUrn: organizationUrnFromSalesUrn(position.companyUrn),
      location: text(position.location),
      description: text(position.description),
      startYear: position.startedOn?.year,
      startMonth: position.startedOn?.month,
      endYear: position.endedOn?.year,
      endMonth: position.endedOn?.month,
      isCurrent: Boolean(position.current),
    }));
}

function leadEducations(lead: ReadonlyLead): SaveCrmPersonEducationInput[] | undefined {
  const educations = lead.extra?.educations;
  if (!educations) return undefined;

  return educations
    .filter((education) => education.eduId !== undefined && education.eduId !== null)
    .map((education) => ({
      linkedinEducationId: String(education.eduId),
      schoolName: text(education.schoolName || education.schoolResolutionResult?.name),
      schoolLinkedinUrn: text(education.schoolResolutionResult?.entityUrn),
      degree: text(education.degree),
      fieldsOfStudy: uniqueTexts(education.fieldsOfStudy ?? []),
    }));
}

/**
 * Builds the CRM save input from a captured Sales Navigator lead. Only
 * profile data is included; relationship state (degree, invitations, saved
 * lists), counters and insights change too often to store.
 *
 * Returns `null` when the lead has no stable identifier yet.
 */
export function buildSavePersonInput(lead: ReadonlyLead): SaveCrmPersonInput | null {
  const ids = getLeadPersonIds(lead);
  if (!ids.linkedinMemberId && !ids.salesNavigatorId) return null;

  const main = lead.main;
  const extra = lead.extra;
  const search = lead.searchResult;

  const currentPosition =
    main?.positions?.find((position) => position.current) ??
    search?.currentPositions?.find((position) => position.current) ??
    main?.positions?.[0] ??
    search?.currentPositions?.[0];

  return {
    ...ids,
    publicIdentifier: publicIdentifierFromUrl(main?.flagshipProfileUrl),
    profileUrl: webUrl(main?.flagshipProfileUrl),
    firstName: text(main?.firstName || search?.firstName),
    lastName: text(main?.lastName || search?.lastName),
    headline: text(main?.headline),
    summary: text(main?.summary),
    location: text(main?.location || search?.geoRegion),
    currentTitle: text(main?.defaultPosition?.title || currentPosition?.title),
    currentCompanyName: text(main?.defaultPosition?.companyName || currentPosition?.companyName),
    currentCompanyLinkedinUrn: organizationUrnFromSalesUrn(
      main?.defaultPosition?.companyUrn || currentPosition?.companyUrn,
    ),
    profileImageUrl: webUrl(getLeadAvatarUrl(lead)),
    skills: extra?.skills ? uniqueTexts(extra.skills.map((skill) => skill.name)) : undefined,
    languages: extra?.languages
      ? uniqueTexts(
          extra.languages.map((language: unknown) =>
            typeof language === 'string' ? language : (language as { name?: string } | null)?.name,
          ),
        )
      : undefined,
    isPremium: extra?.memberBadges?.premium,
    isOpenLink: extra?.memberBadges?.openLink,
    isJobSeeker: extra?.memberBadges?.jobSeeker,
    positions: leadPositions(lead),
    educations: leadEducations(lead),
  };
}
