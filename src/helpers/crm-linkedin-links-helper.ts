import { BASE_URL } from '@/constants/urls';
import { organizationUrnFromSalesUrn } from '@/helpers/crm-person-helper';
import { getExternalHref, getSalesNavigatorCompanyUrl } from '@/helpers/url-helpers';
import type { CrmCompany, CrmPerson } from '@/types/crm/data';

/** Where a CRM record can be opened; null when it has no proper link. */
export interface CrmLinkedInLinks {
  linkedin: string | null;
  salesNavigator: string | null;
}

/** The stored address, if it is a LinkedIn page whose path matches. */
function linkedInHref(value: unknown, path: RegExp) {
  const href = getExternalHref(value);
  if (!href) return null;

  const { hostname, pathname } = new URL(href);
  const isLinkedIn = hostname === 'linkedin.com' || hostname.endsWith('.linkedin.com');

  return isLinkedIn && path.test(pathname) ? href : null;
}

export function getPersonLinkedInLinks(
  person: Pick<CrmPerson, 'profileUrl' | 'publicIdentifier' | 'salesNavigatorId'>,
): CrmLinkedInLinks {
  const { profileUrl, publicIdentifier, salesNavigatorId } = person;

  return {
    linkedin:
      linkedInHref(profileUrl, /^\/(in|pub)\/[^/]+/) ??
      (publicIdentifier ? `${BASE_URL}/in/${publicIdentifier}` : null),
    salesNavigator: salesNavigatorId
      ? `${BASE_URL}/sales/lead/${salesNavigatorId}`
      : linkedInHref(profileUrl, /^\/sales\/(lead|people)\/[^/]+/),
  };
}

/** A company's saved address is often its Sales Navigator page, so both come from its id too. */
export function getCompanyLinkedInLinks(
  company: Pick<CrmCompany, 'profileUrl' | 'linkedinUrn'>,
): CrmLinkedInLinks {
  const { profileUrl, linkedinUrn } = company;
  const urn = organizationUrnFromSalesUrn(linkedinUrn);

  return {
    linkedin:
      linkedInHref(profileUrl, /^\/(company|school|showcase)\/[^/]+/) ??
      (urn ? `${BASE_URL}/company/${urn.split(':').pop()}` : null),
    salesNavigator: urn
      ? getSalesNavigatorCompanyUrl(urn)
      : linkedInHref(profileUrl, /^\/sales\/company\/[^/]+/),
  };
}
