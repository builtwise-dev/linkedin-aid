import { getCompanyDetails } from '@/helpers/crm-company-helper';
import { organizationUrnFromSalesUrn } from '@/helpers/crm-person-helper';
import { getDisplayImageUrl } from '@/helpers/image-helper';
import type { SaveCrmCompanyInput } from '@/composables/crm/useCrmCompanies';
import type { OptionalDeepReadonly } from '@/types/common';
import type { DisplayImage } from '@/types/linkedin/common';
import type { Company } from '@/types/linkedin/company/company';

const validWebUrl = (value?: string | null) =>
  value && /^https?:\/\//i.test(value) ? value : undefined;

/** Builds the CRM save input from a captured company, or `null` when it cannot be identified. */
export function buildSaveCompanyInput(
  company: OptionalDeepReadonly<Company>,
): SaveCrmCompanyInput | null {
  const name = company.main?.name;
  // The CRM stores the organization URN, which positions of saved people use too.
  const linkedinUrn = organizationUrnFromSalesUrn(company.entityUrn);
  if (!name || !linkedinUrn) return null;

  return {
    linkedinUrn,
    name,
    profileUrl: validWebUrl(company.profileUrl || company.main?.flagshipCompanyUrl),
    ...getCompanyDetails(company),
    logoUrl: validWebUrl(
      getDisplayImageUrl(company.main?.companyPictureDisplayImage as DisplayImage | undefined),
    ),
  };
}
