import { BASE_URL } from '@/constants/urls';
import { parseLinkedInUrn } from '@/helpers/urn';
import type { LinkedInRecord } from '@/types/crm/page-notice';

export function isSalesNavigatorLeadUrl(url: string): boolean {
  return /\/sales\/lead\/[^/?#]+/.test(url);
}

export function isSalesNavigatorCompanyUrl(url: string): boolean {
  return /\/sales\/company\/[^/?#]+/.test(url);
}

export function isSalesNavigatorPeopleSearchUrl(url: string): boolean {
  return /\/sales\/search\/people/.test(url);
}

export function isSalesNavigatorCompanySearchUrl(url: string): boolean {
  return /\/sales\/search\/company/.test(url);
}

/** The lead or company that a Sales Navigator address belongs to. */
export function getLinkedInRecordFromUrl(url?: string): LinkedInRecord | undefined {
  const personId = url?.match(/\/sales\/lead\/(?:\(|%28)?(AC[\w-]+)/i)?.[1];
  if (personId) return { type: 'person', id: personId };

  const companyId = url?.match(/\/sales\/company\/(\d+)/)?.[1];
  return companyId ? { type: 'company', id: companyId } : undefined;
}

/** A profile on regular LinkedIn, not in Sales Navigator. */
export function isLinkedInProfileUrl(url: string): boolean {
  return /linkedin\.com\/in\/[^/?#]+/.test(url);
}

export function isConnectionRequestApiUrl(url: string): boolean {
  return /\/voyagerRelationshipsDashMemberRelationships\?(?:.*&)?action=verifyQuotaAndCreate/.test(url);
}

/** Whether the popup shows what was captured from this LinkedIn page. */
export function isCapturedPageUrl(url: string): boolean {
  return (
    url.includes('linkedin.com') &&
    (isSalesNavigatorLeadUrl(url) ||
      isSalesNavigatorCompanyUrl(url) ||
      isSalesNavigatorPeopleSearchUrl(url))
  );
}

export function getSalesNavigatorCompanyUrl(urn: string): string | null {
  try {
    const { id } = parseLinkedInUrn(urn);
    return `${BASE_URL}/sales/company/${id}`;
  } catch (e) {
    return null;
  }
}

export function getSalesNavigatorLeadUrl(urn: string): string | null {
  try {
    const { id } = parseLinkedInUrn(urn);
    return `${BASE_URL}/sales/lead/${id}`;
  } catch (e) {
    return null;
  }
}

export function normalizeSalesNavigatorLeadUrl(url: string): string {
  const normalized = normalizeUrl(url);
  // Matches .../sales/lead/ID where ID can be (ID) or just ID
  const match = normalized.match(/(.*\/sales\/lead\/)\(?([^/?#)]+)\)?/);
  if (match) {
    const [, prefix, id] = match;
    return `${prefix}${id}`;
  }
  return normalized;
}

export function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.origin + parsed.pathname;
  } catch (e) {
    return url.split(/[?#]/)[0];
  }
}

/**
 * Turns a typed or stored web address into a safe link target. Addresses without a protocol
 * get https; anything that is not a web address (including `javascript:` URLs) gives null.
 */
export function getExternalHref(value: unknown): string | null {
  const text = String(value ?? '').trim();
  if (!text || /\s/.test(text)) return null;

  const hasProtocol = /^[a-z][a-z\d+.-]*:\/\//i.test(text);

  try {
    const parsed = new URL(hasProtocol ? text : `https://${text}`);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;

    // Without a protocol, only text that reads as a domain counts (not `mailto:a@b.com`).
    if (!hasProtocol && (parsed.username || !parsed.hostname.includes('.'))) return null;

    return parsed.href;
  } catch (e) {
    return null;
  }
}

/** Shortens a web address for display: no protocol, `www.` or trailing slash. */
export function getUrlLabel(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/$/, '');
}
