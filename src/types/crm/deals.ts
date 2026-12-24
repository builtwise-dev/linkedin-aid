import type { CrmFieldValue, CrmTagsFieldValue } from './data';

export interface DealStage {
  id: string;
  name: string;
  position: number;
  category: string;
}

export interface DealPerson {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  profileImageUrl?: string | null;
}

export interface DealPipeline {
  id: string;
  name: string;
  isDefault: boolean;
  stages: DealStage[];
}

export interface Deal {
  id: string;
  title: string;
  description?: string | null;
  amount?: string | null;
  currency: string;
  expectedCloseAt?: string | null;
  closedAt?: string | null;
  labels?: string[];
  probability?: number | null;
  forecastCategory?: string | null;
  lossReason?: string | null;
  ownerId?: string | null;
  economicBuyerId?: string | null;
  championId?: string | null;
  lastInteractionAt?: string | null;
  companyId: string;
  pipelineId: string;
  stageId: string;
  company: { id: string; name: string; logoUrl?: string | null };
  stage: DealStage;
  people: { personId: string; person: DealPerson }[];
  /** Values of fields without a property of their own, custom ones included. */
  customFieldValues?: CrmFieldValue[];
  /** Tag ids per tags field: the predefined "tags" field and custom ones. */
  tagValues?: CrmTagsFieldValue[];
  createdAt?: string;
  updatedAt: string;
}

export interface DealFormValues {
  title: string;
  companyId: string;
  stageId: string;
  description: string;
  amount: string;
  currency: string;
  expectedCloseAt: string;
  personIds: string[];
}

export interface PipelineFormValues {
  name: string;
  stages: string[];
}
