export interface CrmPerson {
  id: string;
  linkedinUrn: string;
  profileImageUrl?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  headline?: string | null;
  currentTitle?: string | null;
  currentCompanyName?: string | null;
  lifecycleStage: string;
  connectionStatus: string;
  outreachStatus: string;
  companyRelationships: {
    companyId: string;
    roleTitle?: string | null;
    isCurrent: boolean;
    company: { id: string; name: string };
  }[];
  updatedAt: string;
}

export interface CrmCompany {
  id: string;
  linkedinUrn: string;
  name: string;
  logoUrl?: string | null;
  industry?: string | null;
  location?: string | null;
  lifecycleStage: string;
  accountClassification: string;
  peopleCount?: number;
  updatedAt: string;
}

export interface CrmTag {
  id: string;
  name: string;
  createdAt: string;
  peopleCount: number;
  companiesCount: number;
  dealsCount: number;
}

export interface CrmSegment {
  id: string;
  name: string;
  entityType: 'people' | 'companies' | 'deals';
  filterField?: string | null;
  filterValue?: string | null;
  tagId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CrmDealSummary {
  id: string;
  title: string;
  amount?: string | null;
  currency: string;
  stageId: string;
  stage: { id: string; name: string };
  company: { name: string };
}

export interface CrmNote {
  id: string;
  body: string;
  personId?: string | null;
  companyId?: string | null;
  dealId?: string | null;
  createdAt: string;
}

export interface CrmTask {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  dueAt?: string | null;
  personIds: string[];
  companyIds: string[];
  dealIds: string[];
  updatedAt: string;
}

export interface CrmInteraction {
  id: string;
  kind: string;
  summary?: string | null;
  channel?: string | null;
  outcome?: string | null;
  occurredAt: string;
  personId?: string | null;
  companyId?: string | null;
  dealId?: string | null;
}
