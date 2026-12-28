import type { OptionalDeepReadonly } from '@/types/common';
import type { SearchSession } from '@/types/linkedin/search/search';

/** Captured lead URNs in LinkedIn result order, without repeats. */
export function getSearchSessionLeadUrns(
  searchSession: OptionalDeepReadonly<SearchSession>,
): string[] {
  // Page numbers are integer keys, so they are always listed in ascending order.
  return [...new Set(Object.values(searchSession.leadUrnsByPage).flat())];
}

export function getSearchSessionProgress(searchSession: OptionalDeepReadonly<SearchSession>) {
  const total = searchSession.total || 0;
  const capturedLeads = getSearchSessionLeadUrns(searchSession).length;

  return {
    total,
    capturedLeads,
    capturedPages: Object.keys(searchSession.leadUrnsByPage).length,
    totalPages: searchSession.pageSize ? Math.ceil(total / searchSession.pageSize) : 0,
    percent: total ? Math.min(100, (capturedLeads / total) * 100) : 100,
    isComplete: capturedLeads >= total,
  };
}
