import type { SalesApiProfiles } from '@/types/linkedin/lead/salesApiProfiles';
import type { SalesApiProfiles2 } from '@/types/linkedin/lead/salesApiProfiles2';
import type { SalesApiInsightsV2 } from '@/types/linkedin/lead/salesApiInsightsV2';
import type { LeadSearchResult } from '@/types/linkedin/search/salesApiLeadSearch';

export interface Lead {
  entityUrn: string;
  profileUrl?: string;
  main?: SalesApiProfiles;
  extra?: SalesApiProfiles2;
  insights?: SalesApiInsightsV2;
  searchResult?: LeadSearchResult;
  updatedAt: number;
}
