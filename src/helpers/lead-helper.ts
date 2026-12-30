import { getDisplayImageUrl, isImageExpired } from './image-helper';
import type { Lead } from '@/types/linkedin/lead/lead';
import type { Company } from '@/types/linkedin/company/company';
import type { Position } from '@/types/linkedin/lead/salesApiProfiles';
import type { DecoratedPosition } from '@/types/linkedin/search/salesApiLeadSearch';
import type { OptionalDeepReadonly } from '@/types/common';

export function getEffectivePositions<T extends Position | DecoratedPosition>(
  leadUrn: string,
  positions: T[],
  relationsMap: OptionalDeepReadonly<Record<string, Record<number, string>>>,
  companiesMap: OptionalDeepReadonly<Record<string, Company>>
): T[] {
  const relations = relationsMap[leadUrn];
  if (!relations) return positions;

  return positions.map(pos => {
    const assignedCompanyUrn = relations[pos.posId];
    if (assignedCompanyUrn) {
      const company = companiesMap[assignedCompanyUrn];
      const newPos = { ...pos } as any;
      newPos.companyUrn = assignedCompanyUrn;
      newPos.companyName = company?.main?.name || pos.companyName;
      newPos.isManuallyLinked = true;

      // Update companyUrnResolutionResult if it exists
      if (newPos.companyUrnResolutionResult) {
        newPos.companyUrnResolutionResult = {
          ...newPos.companyUrnResolutionResult,
          entityUrn: assignedCompanyUrn,
          name: company?.main?.name || newPos.companyUrnResolutionResult.name,
          industry: company?.main?.industry || newPos.companyUrnResolutionResult.industry
        };
      }
      return newPos as T;
    }
    return pos;
  });
}

export function getEffectiveLeadPositions(
  lead: Lead,
  relationsMap: Record<string, Record<number, string>>,
  companiesMap: Record<string, Company>
) {
  const mainPositions = lead.main?.positions || [];
  const searchPositions = lead.searchResult?.currentPositions || [];

  return {
    mainPositions: getEffectivePositions(lead.entityUrn, mainPositions, relationsMap, companiesMap),
    searchPositions: searchPositions
  };
}

/** The current job shown first, preferring one whose company was assigned by hand. */
export function getPrimaryPosition(
  lead: OptionalDeepReadonly<Lead>,
  relationsMap: OptionalDeepReadonly<Record<string, Record<number, string>>>,
  companiesMap: OptionalDeepReadonly<Record<string, Company>>,
) {
  const mainPositions = lead.main?.positions as Position[] | undefined;
  const positions: ((Position | DecoratedPosition) & { isManuallyLinked?: boolean })[] =
    mainPositions
      ? getEffectivePositions(lead.entityUrn, mainPositions, relationsMap, companiesMap)
      : ((lead.searchResult?.currentPositions ?? []) as DecoratedPosition[]);

  const current = positions.filter((position) => position.current);
  return current.find((position) => position.isManuallyLinked) ?? current[0] ?? positions[0];
}

export function getLeadAvatarUrl(lead: OptionalDeepReadonly<Lead>): string | null {
  const extraUrl = getDisplayImageUrl(lead.extra?.profilePictureDisplayImage as any);
  const searchUrl = getDisplayImageUrl(lead.searchResult?.profilePictureDisplayImage as any);

  const extraExpired = isImageExpired(extraUrl);
  const searchExpired = isImageExpired(searchUrl);

  if (extraUrl && !extraExpired) return extraUrl;
  if (searchUrl && !searchExpired) return searchUrl;

  // Fallback to whichever is available if both are expired or one is missing
  return extraUrl || searchUrl || null;
}
