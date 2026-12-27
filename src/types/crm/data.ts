import type { CompanyEmployeeGrowth, CompanyRevenueRange } from '@/helpers/company-figures-helper';
import type {
  PersonSkillEndorsement,
  PersonVolunteerExperience,
} from '@/helpers/person-details-helper';

export interface CrmPersonPosition {
  id: string;
  linkedinPositionId: string;
  title?: string | null;
  /** Company record of the position; null once that record is deleted. */
  companyId?: string | null;
  companyName?: string | null;
  companyLinkedinUrn?: string | null;
  /** The link may lead to the wrong company, which a member has to check. */
  needsCompanyCheck?: boolean;
  location?: string | null;
  description?: string | null;
  startYear?: number | null;
  startMonth?: number | null;
  endYear?: number | null;
  endMonth?: number | null;
  isCurrent: boolean;
}

/** A company a person belongs or belonged to; several can be current. */
export interface CrmPersonCompanyRelationship {
  companyId: string;
  roleTitle?: string | null;
  isCurrent: boolean;
  /** The company the person is worked with through. */
  isPrimary: boolean;
  company: { id: string; name: string; logoUrl?: string | null };
}

export interface CrmPersonEducation {
  id: string;
  linkedinEducationId: string;
  schoolName?: string | null;
  degree?: string | null;
  fieldsOfStudy: string[];
  startYear?: number | null;
  endYear?: number | null;
}

/** A custom field value; only the property matching the field's type is set. */
export interface CrmFieldValue {
  fieldId: string;
  fieldKey: string;
  textValue?: string | null;
  numberValue?: number | null;
  booleanValue?: boolean | null;
  dateValue?: string | null;
  listValue: string[];
}

export interface CrmPerson {
  id: string;
  linkedinMemberId?: string | null;
  salesNavigatorId?: string | null;
  linkedinProfileId?: string | null;
  publicIdentifier?: string | null;
  profileUrl?: string | null;
  profileImageUrl?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  headline?: string | null;
  summary?: string | null;
  location?: string | null;
  currentTitle?: string | null;
  skills?: string[];
  languages?: string[];
  isPremium?: boolean | null;
  isOpenLink?: boolean | null;
  isJobSeeker?: boolean | null;
  linkedInConnections?: number | null;
  /** Shared with the member who saved the person last, like the degree. */
  sharedConnections?: number | null;
  connectionDegree?: number | null;
  latestActivityType?: string | null;
  latestActivityAt?: string | null;
  latestActivityUrl?: string | null;
  skillEndorsements?: PersonSkillEndorsement[] | null;
  volunteerExperience?: PersonVolunteerExperience[] | null;
  /** Properties a member edited by hand, which LinkedIn saves leave alone. */
  manualProperties?: string[];
  emails?: string[];
  phones?: string[];
  leadSource?: string | null;
  persona?: string | null;
  labels?: string[];
  convertedAt?: string | null;
  /** Null once a member clears it. */
  lifecycleStage?: string | null;
  leadStatus: string;
  connectionStatus: string;
  outreachStatus: string;
  ownerId?: string | null;
  lastInteractionAt?: string | null;
  positions?: CrmPersonPosition[];
  educations?: CrmPersonEducation[];
  companyRelationships: CrmPersonCompanyRelationship[];
  /** Values of fields without a property of their own, custom ones included. */
  customFieldValues?: CrmFieldValue[];
  /** Tag ids per tags field: the predefined "tags" field and custom ones. */
  tagValues?: CrmTagsFieldValue[];
  createdAt?: string;
  updatedAt: string;
}

export interface CrmCompany {
  id: string;
  /** Null for a company without a LinkedIn page. */
  linkedinUrn?: string | null;
  name: string;
  /** Other names, from profiles and from companies merged into this one. */
  alsoKnownAs?: string[];
  /** Companies that were merged into this one. */
  aliases?: { id: string; name: string }[];
  /** The name stands for no actual company, such as "Stealth" or "Freelance". */
  isPlaceholder?: boolean;
  profileUrl?: string | null;
  logoUrl?: string | null;
  industry?: string | null;
  website?: string | null;
  domain?: string | null;
  description?: string | null;
  location?: string | null;
  employeeCountRange?: string | null;
  /** Properties a member edited by hand, which LinkedIn saves leave alone. */
  manualProperties?: string[];
  categories?: string[];
  companyType?: string | null;
  specialties?: string[];
  headquarters?: string | null;
  employeeCount?: number | null;
  yearFounded?: number | null;
  revenueRange?: CompanyRevenueRange | null;
  employeeGrowth?: CompanyEmployeeGrowth[] | null;
  /** At least that many, as LinkedIn rounds larger counts. */
  decisionMakerCount?: number | null;
  foundationDate?: string | null;
  leadSource?: string | null;
  labels?: string[];
  /** Members work with it; others only appear in people's job history. */
  isTracked: boolean;
  /** Null when cleared, or while the company is not tracked, like the account type and owner. */
  lifecycleStage?: string | null;
  accountClassification?: string | null;
  ownerId?: string | null;
  lastInteractionAt?: string | null;
  peopleCount?: number;
  /** People linked to the company. */
  personRelationships?: {
    personId: string;
    firstName?: string | null;
    lastName?: string | null;
    profileImageUrl?: string | null;
    roleTitle?: string | null;
    isCurrent: boolean;
    isPrimary: boolean;
  }[];
  /** Deals of the company, most recently updated first. */
  deals?: { id: string; title: string }[];
  /** Values of fields without a property of their own, custom ones included. */
  customFieldValues?: CrmFieldValue[];
  /** Tag ids per tags field: the predefined "tags" field and custom ones. */
  tagValues?: CrmTagsFieldValue[];
  createdAt?: string;
  updatedAt: string;
}

/** Two companies that may be the same one. */
export interface CrmCompanyDuplicate {
  /** The company to keep. */
  companyId: string;
  duplicateId: string;
  reason: 'same_name' | 'similar_name';
}

/** A position whose LinkedIn link may lead to the wrong company. */
export interface CrmPositionCheck {
  positionId: string;
  personName?: string | null;
  title?: string | null;
  /** The name on the profile. */
  companyName?: string | null;
  /** The name of the linked LinkedIn page. */
  companyPageName?: string | null;
  companyId?: string | null;
  /** Positions to check with the same name and link, this one included. */
  sameLinkCount: number;
}

export interface CrmCompanyReview {
  duplicates: CrmCompanyDuplicate[];
  positions: CrmPositionCheck[];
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
  /** Records using the tag in custom tags fields. */
  fieldValuesCount: number;
}

/** A tag picked in a tags field: an existing tag by id, or a new one by name. */
export type CrmTagChoice = { id: string } | { name: string };

export interface CrmTagsFieldValue {
  fieldKey: string;
  tagIds: string[];
}

export interface CrmTagGroupDeletionImpact {
  tagCount: number;
  assignmentCount: number;
  fields: { id: string; label: string; objectLabel: string }[];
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
