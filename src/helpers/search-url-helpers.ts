import { isSalesNavigatorPeopleSearchUrl, isSalesNavigatorCompanyUrl } from '@/helpers/url-helpers';
import { SearchSessionSource } from '@/types/linkedin/search/search';
import type { OptionalDeepReadonly } from '@/types/common';
import type { SearchSession } from '@/types/linkedin/search/search';

export interface LeadSearchTabSignature {
  origin: string;
  pathname: string;
  query: string | null;
  sessionId: string | null;
}

export function getLeadSearchTabSignature(url: string): LeadSearchTabSignature | null {
  if (!isSalesNavigatorPeopleSearchUrl(url)) {
    return null;
  }

  try {
    const parsed = new URL(url);
    return {
      origin: parsed.origin,
      pathname: parsed.pathname,
      query: parsed.searchParams.get('query'),
      sessionId: parsed.searchParams.get('sessionId'),
    };
  } catch {
    return null;
  }
}

export function leadSearchTabSignaturesEqual(a: LeadSearchTabSignature, b: LeadSearchTabSignature): boolean {
  if (a.origin !== b.origin || a.pathname !== b.pathname) {
    return false;
  }

  const searchSessionKeyA = getSearchSessionKeyFromTabSignature(a);
  const searchSessionKeyB = getSearchSessionKeyFromTabSignature(b);

  return searchSessionKeyA === searchSessionKeyB;
}

function getSearchSessionKeyFromTabSignature(sig: LeadSearchTabSignature): string {
  return getSearchSessionKey(sig.query ?? '', sig.sessionId);
}

function extractFiltersFromQuery(query: string): string {
  const match = query.match(/filters:List\((.*)\)/);
  if (!match) {
    return query;
  }
  const content = match[1];
  let balance = 1;
  for (let i = 0; i < content.length; i++) {
    if (content[i] === '(') balance++;
    else if (content[i] === ')') balance--;
    if (balance === 0) {
      return content.substring(0, i);
    }
  }
  return content;
}

function normalizeFilters(filters: string): string {
  let normalized = decodeURIComponent(filters);

  // Normalize URNs to IDs (e.g., urn:li:organization:5307199 -> 5307199)
  normalized = normalized.replace(/urn:li:[^:]+:(\d+)/g, '$1');

  // Remove ephemeral or descriptive fields that might differ between pages
  normalized = normalized.replace(/,text:[^,)]+/g, '');
  normalized = normalized.replace(/,selectionType:[^,)]+/g, '');
  normalized = normalized.replace(/,parent:\(id:0\)/g, '');

  // Remove whitespace
  normalized = normalized.replace(/\s+/g, '');

  return normalized;
}

export function getSearchSessionKey(query: string, sessionId?: string | null): string {
  const filters = extractFiltersFromQuery(query);
  const normalizedFilters = normalizeFilters(filters);

  if (sessionId) {
    return `sessionId:${sessionId};filters:${normalizedFilters}`;
  }
  return `filters:${normalizedFilters}`;
}

/** Stable search session key from a Sales Navigator people-search tab URL. */
export function getSearchSessionKeyFromTabUrl(tabUrl: string): string | null {
  const sig = getLeadSearchTabSignature(tabUrl);
  if (!sig) {
    return null;
  }
  return getSearchSessionKey(sig.query ?? '', sig.sessionId);
}

export function leadSearchTabUrlsMatch(a: string, b: string, ignoreSessionId: boolean = false): boolean {
  const sigA = getLeadSearchTabSignature(a);
  const sigB = getLeadSearchTabSignature(b);
  if (!sigA || !sigB) {
    return false;
  }
  if (ignoreSessionId) {
    sigA.sessionId = null;
    sigB.sessionId = null;
  }
  return leadSearchTabSignaturesEqual(sigA, sigB);
}

export function findSearchSessionForTabUrl(
  searchSessions: OptionalDeepReadonly<SearchSession[]>,
  tabUrl: string,
): OptionalDeepReadonly<SearchSession> | null {
  const isCompanyPage = isSalesNavigatorCompanyUrl(tabUrl);
  const source = isCompanyPage ? SearchSessionSource.COMPANY : SearchSessionSource.SEARCH;

  // 1. Try exact match
  let matching = searchSessions.filter(
    s => s.source === source && s.tabUrl && leadSearchTabUrlsMatch(s.tabUrl, tabUrl),
  );

  // 2. If no exact match, try ignoring sessionId completely
  if (matching.length === 0) {
    matching = searchSessions.filter(
      s => s.source === source && s.tabUrl && leadSearchTabUrlsMatch(s.tabUrl, tabUrl, true),
    );
  }

  if (matching.length === 0) {
    return null;
  }
  return matching.sort((a, b) => b.updatedAt - a.updatedAt)[0];
}
