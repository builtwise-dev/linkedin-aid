import { companySummary } from '@/helpers/crm-company-relationship-helper';
import {
  getCompanyLinkedInLinks,
  getPersonLinkedInLinks,
  type CrmLinkedInLinks,
} from '@/helpers/crm-linkedin-links-helper';
import { getCompanyMissingInfo, getPersonMissingInfo } from '@/helpers/crm-missing-info-helper';
import {
  getLeadPersonIds,
  organizationUrnFromSalesUrn,
  type LinkedInPersonIds,
} from '@/helpers/crm-person-helper';
import { getDisplayImageUrl } from '@/helpers/image-helper';
import { getLeadAvatarUrl } from '@/helpers/lead-helper';
import type { RecentCrmCompany, RecentCrmPerson } from '@/composables/crm/useCrmRecentRecords';
import type { OptionalDeepReadonly } from '@/types/common';
import type { DisplayImage } from '@/types/linkedin/common';
import type { Company } from '@/types/linkedin/company/company';
import type { Lead } from '@/types/linkedin/lead/lead';

type ReadonlyLead = OptionalDeepReadonly<Lead>;
type ReadonlyCompany = OptionalDeepReadonly<Company>;

export interface RecentRecord {
  id: string;
  kind: 'lead' | 'company';
  name: string;
  details: string;
  imageUrl?: string | null;
  updatedAt: number;
  /** Set when the record was captured in this browser. */
  capturedUrn?: string;
  /** Pages of a saved record; its Sales Navigator page is the one that gets captured. */
  links?: CrmLinkedInLinks;
  /** Basic info a saved record lacks, such as "headline". */
  missingInfo?: string[];
  /** Identifiers a saved record is looked up by. */
  personIds?: LinkedInPersonIds;
  companyUrn?: string;
}

/** How many records a list shows before and after "Show all". */
export const RECENT_PREVIEW_LIMIT = 5;
export const RECENT_LIMIT = 50;

const joinTexts = (texts: (string | null | undefined)[], separator: string) =>
  texts.filter(Boolean).join(separator);

const latest = (records: RecentRecord[]) =>
  records.sort((left, right) => right.updatedAt - left.updatedAt).slice(0, RECENT_LIMIT);

const listFormat = new Intl.ListFormat('en', { type: 'conjunction' });

/** `Missing headline and location`; empty when the record is complete. */
export const getMissingInfoText = ({ missingInfo }: RecentRecord) =>
  missingInfo?.length ? `Missing ${listFormat.format(missingInfo)}` : '';

/** Leads and companies whose page was opened; search results alone do not count. */
export function getRecentlyViewed(
  leads: readonly ReadonlyLead[],
  companies: readonly ReadonlyCompany[],
): RecentRecord[] {
  const viewedLeads = leads.flatMap((lead): RecentRecord[] => {
    const { main } = lead;
    if (!main) return [];

    const position = main.defaultPosition;
    return [
      {
        id: lead.entityUrn,
        kind: 'lead',
        name: joinTexts([main.firstName, main.lastName], ' ') || 'Unnamed lead',
        details: joinTexts([position?.title, position?.companyName], ' · ') || main.headline || '',
        imageUrl: getLeadAvatarUrl(lead),
        updatedAt: lead.updatedAt,
        capturedUrn: lead.entityUrn,
      },
    ];
  });

  const viewedCompanies = companies.flatMap((company): RecentRecord[] => {
    const { main } = company;
    if (!main) return [];

    return [
      {
        id: company.entityUrn,
        kind: 'company',
        name: main.name || 'Unnamed company',
        details: joinTexts([main.industry, main.location], ' · '),
        imageUrl: getDisplayImageUrl(main.companyPictureDisplayImage as DisplayImage | undefined),
        updatedAt: company.updatedAt,
        capturedUrn: company.entityUrn,
      },
    ];
  });

  return latest([...viewedLeads, ...viewedCompanies]);
}

/** Saved people and companies, linked to what was captured of them. */
export function getRecentlySaved(
  people: readonly RecentCrmPerson[],
  companies: readonly RecentCrmCompany[],
  capturedLeads: readonly ReadonlyLead[],
  capturedCompanies: readonly ReadonlyCompany[],
): RecentRecord[] {
  const leadUrns = new Map<string, string>();

  // The full profile is preferred over a search result of the same person.
  for (const lead of [...capturedLeads].sort(
    (left, right) => Number(!!right.main) - Number(!!left.main) || right.updatedAt - left.updatedAt,
  )) {
    const { linkedinMemberId, salesNavigatorId } = getLeadPersonIds(lead);
    for (const id of [linkedinMemberId, salesNavigatorId]) {
      if (id && !leadUrns.has(id)) leadUrns.set(id, lead.entityUrn);
    }
  }

  const companyUrns = new Map(
    capturedCompanies.map((company) => [
      organizationUrnFromSalesUrn(company.entityUrn),
      company.entityUrn,
    ]),
  );

  const savedPeople = people.map(
    (person): RecentRecord => ({
      id: person.id,
      kind: 'lead',
      name: joinTexts([person.firstName, person.lastName], ' ') || 'Unnamed person',
      details: joinTexts([person.currentTitle || person.headline, companySummary(person)], ' · '),
      imageUrl: person.profileImageUrl,
      updatedAt: Date.parse(person.updatedAt),
      capturedUrn:
        leadUrns.get(person.linkedinMemberId ?? '') ?? leadUrns.get(person.salesNavigatorId ?? ''),
      links: getPersonLinkedInLinks(person),
      missingInfo: getPersonMissingInfo(person),
      personIds: {
        linkedinMemberId: person.linkedinMemberId ?? undefined,
        salesNavigatorId: person.salesNavigatorId ?? undefined,
      },
    }),
  );

  const savedCompanies = companies.map(
    (company): RecentRecord => ({
      id: company.id,
      kind: 'company',
      name: company.name,
      details: joinTexts([company.industry, company.location], ' · '),
      imageUrl: company.logoUrl,
      updatedAt: Date.parse(company.updatedAt),
      capturedUrn: company.linkedinUrn ? companyUrns.get(company.linkedinUrn) : undefined,
      links: getCompanyLinkedInLinks(company),
      missingInfo: getCompanyMissingInfo(company),
      companyUrn: company.linkedinUrn ?? undefined,
    }),
  );

  return latest([...savedPeople, ...savedCompanies]);
}
