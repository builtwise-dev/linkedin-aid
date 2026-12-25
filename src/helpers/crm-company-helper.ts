import {
  parseDisplayCount,
  parseEmployeeGrowth,
  parseRevenueRange,
} from '@/helpers/company-figures-helper';
import { trimmedText, uniqueTexts } from '@/helpers/text-helper';
import type { Company } from '@/types/linkedin/company/company';
import type { Headquarters } from '@/types/linkedin/company/salesApiCompanies';
import type { SalesApiCompanies2 } from '@/types/linkedin/company/salesApiCompanies2';
import type { OptionalDeepReadonly } from '@/types/common';
import type { SaveCrmCompanyDetails } from '@/composables/crm/useCrmCompanies';

type ReadonlyCompany = OptionalDeepReadonly<Company>;

// Limits of the API, which rejects the whole save when one value is off.
const MAX_LENGTHS = {
  industry: 300,
  website: 2048,
  description: 10000,
  location: 300,
  employeeCountRange: 100,
  companyType: 200,
  specialty: 320,
  headquarters: 300,
};
const MAX_SPECIALTIES = 100;
const MAX_INTEGER = 2 ** 31 - 1;

const limited = (value: string | null | undefined, field: keyof typeof MAX_LENGTHS) =>
  trimmedText(value?.trim().slice(0, MAX_LENGTHS[field]));

const integerBetween = (value: number | null | undefined, min: number, max: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
    ? value
    : undefined;

/** A public web address; the API takes no other. */
function websiteUrl(value?: string | null) {
  const url = trimmedText(value);
  if (!url || url.length > MAX_LENGTHS.website || /[\s<>]/.test(url)) return undefined;

  try {
    const { protocol, hostname } = new URL(url);
    const isPublic = /^([a-z\d-]+\.)+([a-z]{2,}|xn--[a-z\d-]+)$/i.test(hostname);
    return /^https?:$/.test(protocol) && isPublic ? url : undefined;
  } catch {
    return undefined;
  }
}

/** The address on one line, from the street to the country. */
function headquartersText(headquarters?: OptionalDeepReadonly<Headquarters> | null) {
  if (!headquarters) return undefined;

  const { line1, line2, city, geographicArea, postalCode, country } = headquarters;
  const address = uniqueTexts([line1, line2, city, geographicArea, postalCode, country]);
  return limited(address.join(', '), 'headquarters');
}

/** Details of a captured company; what LinkedIn did not show is left out. */
export function getCompanyDetails(company: ReadonlyCompany): SaveCrmCompanyDetails {
  const { main } = company;
  // Lead searches capture the counts together with the main data.
  const counts = {
    ...(main as Partial<SalesApiCompanies2> | undefined),
    ...company.extra,
  } as Partial<SalesApiCompanies2>;

  return {
    industry: limited(main?.industry, 'industry'),
    website: websiteUrl(main?.website),
    description: limited(main?.description, 'description'),
    location: limited(main?.location, 'location'),
    employeeCountRange: limited(counts.employeeCountRange, 'employeeCountRange'),
    employeeCount: integerBetween(counts.employeeCount, 0, MAX_INTEGER),
    companyType: limited(main?.type, 'companyType'),
    specialties: main?.specialties
      ? uniqueTexts(main.specialties)
          .filter((specialty) => specialty.length <= MAX_LENGTHS.specialty)
          .slice(0, MAX_SPECIALTIES)
      : undefined,
    headquarters: headquartersText(main?.headquarters),
    yearFounded: integerBetween(main?.yearFounded, 1000, 9999),
    revenueRange: parseRevenueRange(main?.revenueRange),
    employeeGrowth: parseEmployeeGrowth(main?.employeeGrowthPercentages),
    decisionMakerCount: integerBetween(
      parseDisplayCount(counts.decisionMakersDisplayCount),
      0,
      MAX_INTEGER,
    ),
  };
}
