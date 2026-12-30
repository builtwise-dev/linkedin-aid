import type { ConnectionRequest } from '@/types/connection-request/connection-request';
import type { Lead } from '@/types/linkedin/lead/lead';
import type { Company } from '@/types/linkedin/company/company';
import type { SearchSession } from '@/types/linkedin/search/search';

export function matchesLead(
  lead: Lead,
  query: string,
  relationsMap?: Record<string, Record<number, string>>,
  companiesMap?: Record<string, Company>
): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  const main = lead.main;
  const sr = lead.searchResult;

  const matchesBase = (
    main?.fullName?.toLowerCase().includes(q) ||
    main?.headline?.toLowerCase().includes(q) ||
    main?.location?.toLowerCase().includes(q) ||
    main?.summary?.toLowerCase().includes(q) ||
    main?.positions?.some(p => p.title?.toLowerCase().includes(q) || p.companyName?.toLowerCase().includes(q)) ||
    sr?.fullName?.toLowerCase().includes(q) ||
    sr?.summary?.toLowerCase().includes(q) ||
    sr?.currentPositions?.some(p => p.title?.toLowerCase().includes(q) || p.companyName?.toLowerCase().includes(q))
  ) ?? false;

  if (matchesBase) return true;

  // Check manual relations
  if (relationsMap && companiesMap) {
    const relations = relationsMap[lead.entityUrn];
    if (relations) {
      return Object.values(relations).some(companyUrn => {
        const company = companiesMap[companyUrn];
        return company?.main?.name?.toLowerCase().includes(q);
      });
    }
  }

  return false;
}

export function matchesLeadName(lead: Lead, query: string): boolean {
  const q = query.toLowerCase();

  return (
    lead.main?.fullName?.toLowerCase().includes(q) ||
    lead.searchResult?.fullName?.toLowerCase().includes(q)
  ) ?? false;
}

export function matchesCompany(company: Company, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  const main = company.main;

  return (
    main?.name?.toLowerCase().includes(q) ||
    main?.industry?.toLowerCase().includes(q) ||
    main?.location?.toLowerCase().includes(q) ||
    main?.description?.toLowerCase().includes(q) ||
    main?.specialties?.some(s => s.toLowerCase().includes(q))
  ) ?? false;
}

/** `leadUrns` are the leads already found by name; a session with any of them matches too. */
export function matchesSearchSession(
  searchSession: SearchSession,
  query: string,
  companyName?: string,
  leadUrns?: Set<string>,
  personaName?: string,
): boolean {
  if (!query) return true;
  const q = query.toLowerCase();

  return (
    searchSession.query?.toLowerCase().includes(q) ||
    searchSession.searchTitle?.toLowerCase().includes(q) ||
    companyName?.toLowerCase().includes(q) ||
    personaName?.toLowerCase().includes(q) ||
    Object.values(searchSession.leadUrnsByPage).some(urns => urns.some(urn => leadUrns?.has(urn)))
  ) ?? false;
}

export function matchesConnectionRequest(
  request: Readonly<ConnectionRequest>,
  query: string,
  /** What is shown from the captured lead. */
  leadTexts: (string | undefined)[] = [],
): boolean {
  if (!query) return true;
  const q = query.toLowerCase();

  return [
    request.name,
    request.headline,
    request.note,
    request.profileUrl,
    ...leadTexts,
  ].some((text) => text?.toLowerCase().includes(q));
}
