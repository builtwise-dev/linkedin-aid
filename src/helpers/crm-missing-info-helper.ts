import type { CrmCompany, CrmPerson } from '@/types/crm/data';

/** Basic info with the properties that can hold it; one of them is enough. */
interface BasicInfo<T> {
  label: string;
  properties: readonly (keyof T & string)[];
}

// Only what practically every Sales Navigator page shows. Optional info, such as a
// summary or website, may not exist there either, so opening the page would not help.
const PERSON_INFO: readonly BasicInfo<CrmPerson>[] = [
  { label: 'name', properties: ['firstName', 'lastName'] },
  { label: 'headline', properties: ['headline'] },
  { label: 'location', properties: ['location'] },
];

const COMPANY_INFO: readonly BasicInfo<CrmCompany>[] = [
  { label: 'industry', properties: ['industry'] },
  { label: 'company size', properties: ['employeeCountRange', 'employeeCount'] },
];

const isEmpty = (value: unknown) =>
  value === null || value === undefined || (typeof value === 'string' && !value.trim());

/** LinkedIn saves leave properties edited by hand alone, so a cleared one is not missing. */
function missingInfo<T extends { manualProperties?: string[] }>(
  record: Partial<T>,
  info: readonly BasicInfo<T>[],
) {
  return info
    .filter(({ properties }) =>
      properties.every(
        (property) => isEmpty(record[property]) && !record.manualProperties?.includes(property),
      ),
    )
    .map(({ label }) => label);
}

/** Basic info the person lacks, which their Sales Navigator page shows. */
export function getPersonMissingInfo(person: Partial<CrmPerson>) {
  return missingInfo<CrmPerson>(person, PERSON_INFO);
}

/**
 * Basic info the company lacks, which its Sales Navigator page shows. Companies nobody
 * works with and names that stand for no actual company need none.
 */
export function getCompanyMissingInfo(company: Partial<CrmCompany>) {
  if (!company.isTracked || company.isPlaceholder) return [];

  return missingInfo<CrmCompany>(company, COMPANY_INFO);
}
