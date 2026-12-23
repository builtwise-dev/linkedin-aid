import type { CrmPerson, CrmPersonCompanyRelationship } from '@/types/crm/data';

type Relationships = readonly CrmPersonCompanyRelationship[];

export function primaryCompany(relationships: Relationships) {
  return relationships.find((relationship) => relationship.isPrimary);
}

/** Current companies, the primary one first. */
export function currentCompanies(relationships: Relationships) {
  return relationships
    .filter((relationship) => relationship.isCurrent)
    .sort((left, right) => Number(right.isPrimary) - Number(left.isPrimary));
}

/** The primary company when the person no longer works there. */
export function outdatedPrimaryCompany(relationships: Relationships) {
  const primary = primaryCompany(relationships);
  return primary && !primary.isCurrent ? primary : undefined;
}

/** Companies to show beside a person's name: the current ones, else the primary one. */
export function companySummary(person: Pick<CrmPerson, 'companyRelationships'>) {
  const current = currentCompanies(person.companyRelationships);
  const shown = current.length ? current : [primaryCompany(person.companyRelationships)];

  return shown.flatMap((relationship) => relationship?.company.name ?? []).join(', ');
}
