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

/**
 * Whether the search lists people of one persona at one company. A search can name several, while
 * the session keeps only the first of each, so its leads may belong to another company or persona.
 */
export function isSinglePersonaCompanySearch(
  searchSession: OptionalDeepReadonly<SearchSession>,
): boolean {
  return ['CURRENT_COMPANY', 'PERSONA'].every((type) => {
    // One parenthesised value, which can hold nested ones such as `parent:(id:0)`.
    const value = searchSession.query.match(
      new RegExp(`type:${type},values:List\\((\\((?:[^()]|\\([^()]*\\))*\\))\\)`),
    )?.[1];

    return !!value && !value.includes('selectionType:EXCLUDED');
  });
}

interface LeadBatch {
  /** Lead URNs in result order; a result without one keeps its place. */
  urns: (string | undefined)[];
  start: number;
  count: number;
  total: number;
}

/**
 * Adds a loaded batch to the saved pages. LinkedIn can change the page size within one list, so
 * the saved leads first move to the pages of the new size. A page is replaced only when the batch
 * covers all of it; otherwise the batch adds to it.
 */
export function mergeLeadPages(
  savedPages: Record<number, string[]>,
  savedPageSize: number,
  { urns, start, count, total }: LeadBatch,
): Record<number, string[]> {
  if (!count) return savedPages;

  const pages: Record<number, string[]> = {};

  Object.entries(savedPages).forEach(([key, savedUrns]) => {
    if (!savedPageSize || savedPageSize === count) {
      pages[Number(key)] = [...savedUrns];
      return;
    }

    savedUrns.forEach((urn, index) => {
      const page = Math.floor((Number(key) * savedPageSize + index) / count);
      (pages[page] ??= []).push(urn);
    });
  });

  const firstPage = Math.floor(start / count);
  const lastPage = Math.max(firstPage, Math.floor((Math.min(start + count, total) - 1) / count));

  for (let page = firstPage; page <= lastPage; page++) {
    const pageStart = page * count;
    const pageEnd = pageStart + count;

    const batchUrns = urns
      .slice(Math.max(0, pageStart - start), pageEnd - start)
      .filter((urn) => urn !== undefined);

    const isCovered = start <= pageStart && start + count >= Math.min(pageEnd, total);

    pages[page] = isCovered ? batchUrns : [...new Set([...(pages[page] ?? []), ...batchUrns])];
  }

  return pages;
}
