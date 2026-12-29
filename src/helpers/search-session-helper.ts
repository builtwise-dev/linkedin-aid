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

/** The persona name written in the saved search itself, as LinkedIn often labels filter values. */
export function getPersonaNameFromSearch(
  searchSession: OptionalDeepReadonly<SearchSession>,
): string | undefined {
  const { personaId, query, tabUrl } = searchSession;
  if (!personaId) return undefined;

  for (const search of [query, getQueryParam(tabUrl)]) {
    const match = search?.match(/type:PERSONA,values:List\(\(id:(\d+),text:([^,)]+)/);
    if (match?.[1] === personaId) return decodeText(match[2]);
  }

  return undefined;
}

function getQueryParam(url?: string): string | null {
  return url && URL.canParse(url) ? new URL(url).searchParams.get('query') : null;
}

/** Filter labels can stay encoded after the URL itself is decoded. */
function decodeText(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
