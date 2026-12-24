import { getEffectivePositions, getLeadAvatarUrl } from '@/helpers/lead-helper';
import { getDisplayImageUrl, isImageExpired } from '@/helpers/image-helper';
import type { DisplayImage } from '@/types/linkedin/common';
import type { Lead } from '@/types/linkedin/lead/lead';
import type { Company } from '@/types/linkedin/company/company';
import type { Position } from '@/types/linkedin/lead/salesApiProfiles';
import type { DecoratedPosition } from '@/types/linkedin/search/salesApiLeadSearch';
import type { OptionalDeepReadonly } from '@/types/common';
import type {
  SaveCrmPersonEducationInput,
  SaveCrmPersonInput,
  SaveCrmPersonPositionInput,
} from '@/composables/crm/useCrmPeople';

type ReadonlyLead = OptionalDeepReadonly<Lead>;

/** Companies assigned to a lead's positions by hand, as lead copy uses them. */
export interface LeadPositionContext {
  /** Company URN per position ID, per lead URN. */
  relations: OptionalDeepReadonly<Record<string, Record<number, string>>>;
  companies: OptionalDeepReadonly<Record<string, Company>>;
}

type LeadPosition = (Position | DecoratedPosition) & { isManuallyLinked?: boolean };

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

/**
 * Positions of a lead, with companies assigned by hand in place of the ones
 * LinkedIn lists. Search results only have the current positions.
 */
function leadPositions(lead: ReadonlyLead, context: LeadPositionContext): LeadPosition[] {
  const positions = lead.main?.positions as Position[] | undefined;

  const listed: LeadPosition[] = positions
    ? getEffectivePositions(lead.entityUrn, positions, context.relations, context.companies)
    : ((lead.searchResult?.currentPositions ?? []) as DecoratedPosition[]);

  return listed.filter((position) => position.posId !== undefined && position.posId !== null);
}

/** The company's logo: from its captured page, else from a position that lists it. */
function companyLogoUrl(urn: string | undefined, lead: ReadonlyLead, context: LeadPositionContext) {
  if (!urn) return undefined;

  const listed = [
    ...(lead.main?.positions ?? []),
    ...(lead.searchResult?.currentPositions ?? []),
  ].filter((item) => (item.companyUrn || item.companyUrnResolutionResult?.entityUrn) === urn);

  // LinkedIn's image links expire, so an old capture may only have a dead one.
  return [
    context.companies[urn]?.main?.companyPictureDisplayImage,
    ...listed.map((item) => item.companyUrnResolutionResult?.companyPictureDisplayImage),
  ]
    .map((image) => webUrl(getDisplayImageUrl(image as DisplayImage | undefined)))
    .find((url) => url && !isImageExpired(url));
}

function positionCompany(position: LeadPosition, lead: ReadonlyLead, context: LeadPositionContext) {
  const urn = position.companyUrn || position.companyUrnResolutionResult?.entityUrn;
  let name = text(position.companyName) ?? text(position.companyUrnResolutionResult?.name);

  // An assigned company that was never captured has its name only in the
  // position it was picked from.
  if (position.isManuallyLinked && urn && !context.companies[urn]?.main?.name) {
    const listed = [
      ...(lead.main?.positions ?? []),
      ...(lead.searchResult?.currentPositions ?? []),
    ].find((item) => (item.companyUrn || item.companyUrnResolutionResult?.entityUrn) === urn);

    name = text(listed?.companyName) ?? name;
  }

  return {
    name,
    // The CRM checks the link by it. A company assigned by hand needs no check,
    // and the position may still have the page name of the one it replaced.
    pageName: position.isManuallyLinked
      ? undefined
      : text(position.companyUrnResolutionResult?.name),
    linkedinUrn: organizationUrnFromSalesUrn(urn),
    logoUrl: companyLogoUrl(urn, lead, context),
  };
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
export function buildSavePersonInput(
  lead: ReadonlyLead,
  context: LeadPositionContext,
): SaveCrmPersonInput | null {
  const ids = getLeadPersonIds(lead);
  if (!ids.linkedinMemberId && !ids.salesNavigatorId) return null;

  const main = lead.main;
  const extra = lead.extra;
  const search = lead.searchResult;

  const listedPositions = leadPositions(lead, context);

  const positions = listedPositions.map((position): SaveCrmPersonPositionInput => {
    const company = positionCompany(position, lead, context);

    return {
      linkedinPositionId: String(position.posId),
      title: text(position.title),
      companyName: company.name,
      companyLinkedinUrn: company.linkedinUrn,
      companyPageName: company.linkedinUrn ? company.pageName : undefined,
      companyLogoUrl: company.logoUrl,
      location: 'location' in position ? text(position.location) : undefined,
      description: text(position.description),
      startYear: position.startedOn?.year,
      startMonth: position.startedOn?.month,
      endYear: 'endedOn' in position ? position.endedOn?.year : undefined,
      endMonth: 'endedOn' in position ? position.endedOn?.month : undefined,
      isCurrent: Boolean(position.current),
    };
  });

  // LinkedIn's default position is the one it shows first on the profile.
  const defaultPosition = main?.defaultPosition;
  const mainPosition =
    positions.find(
      (position) =>
        position.isCurrent && position.linkedinPositionId === String(defaultPosition?.posId),
    ) ??
    positions.find((position) => position.isCurrent) ??
    positions[0];

  return {
    ...ids,
    publicIdentifier: publicIdentifierFromUrl(main?.flagshipProfileUrl),
    profileUrl: webUrl(main?.flagshipProfileUrl),
    firstName: text(main?.firstName || search?.firstName),
    lastName: text(main?.lastName || search?.lastName),
    headline: text(main?.headline),
    summary: text(main?.summary),
    location: text(main?.location || search?.geoRegion),
    currentTitle: text(defaultPosition?.title) ?? mainPosition?.title,
    currentCompanyName: mainPosition?.companyName ?? text(defaultPosition?.companyName),
    currentCompanyLinkedinUrn: mainPosition
      ? mainPosition.companyLinkedinUrn
      : organizationUrnFromSalesUrn(defaultPosition?.companyUrn),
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
    positions: main?.positions || positions.length ? positions : undefined,
    positionsArePartial: !main?.positions,
    educations: leadEducations(lead),
  };
}
