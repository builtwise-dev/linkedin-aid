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
    isPrimary: boolean;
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
  color: string;
  description?: string | null;
  groupId?: string | null;
  createdAt: string;
  peopleCount: number;
  companiesCount: number;
  dealsCount: number;
}

export interface CrmTagGroup {
  id: string;
  name: string;
}

export interface CrmTagFormValues {
  name: string;
  color: string;
  description: string;
  groupId: string | null;
}

export interface CrmTagSection {
  id: string;
  name: string;
  group: CrmTagGroup | null;
  tags: CrmTag[];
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
