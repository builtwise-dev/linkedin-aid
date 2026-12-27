import type { SaveCrmCompanyInput, SavedCrmCompany } from '@/composables/crm/useCrmCompanies';
import type {
  SaveCrmPersonEducationInput,
  SaveCrmPersonInput,
  SaveCrmPersonPositionInput,
  SavedCrmPerson,
} from '@/composables/crm/useCrmPeople';
import { formatEmployeeGrowth, formatRevenueRange } from '@/helpers/company-figures-helper';
import {
  formatActivity,
  formatConnectionDegree,
  formatConnectionStatus,
  formatMonth,
  formatSkillEndorsements,
  formatVolunteerExperience,
} from '@/helpers/person-details-helper';
import type { CrmPersonEducation, CrmPersonPosition } from '@/types/crm/data';

/** A difference between a CRM record and what LinkedIn shows now. */
export interface CrmChange {
  key: string;
  label: string;
  /** What the CRM has; empty when the value is new. */
  from: string;
  /** What LinkedIn has; empty when the value is gone. */
  to: string;
  /** Worth pointing out, unlike a reworded text or a slightly different count. */
  important: boolean;
  /** A member edited the value by hand, so an update leaves it alone. */
  kept: boolean;
  /** The change of a position that stands for the same change of the person's title. */
  includesTitle?: boolean;
}

export const positionKey = (linkedinPositionId: string, change: string) =>
  `position-${linkedinPositionId}-${change}`;

export const educationKey = (linkedinEducationId: string, change = 'details') =>
  `education-${linkedinEducationId}-${change}`;

interface ChangeField<Input> {
  property: keyof Input & string;
  label: string;
  important?: boolean | ((from: unknown, to: unknown) => boolean);
  format?: (value: any) => string;
  /** Texts of a list's items, of which only the ones that differ are shown. */
  items?: (value: any) => string[];
  /** What values are compared by, when it is not the text shown. */
  compareBy?: (value: any) => string;
}

/** Headcounts change all the time; only a shift of this size stands out. */
const NOTABLE_HEADCOUNT_CHANGE = 0.1;

const normalized = (text?: string | null) => (text ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

const isSameText = (first?: string | null, second?: string | null) =>
  normalized(first) === normalized(second);

const formatCount = (count?: number | null) => count?.toLocaleString('en') ?? '';

/** A missing flag means the same as one that is off. */
const formatFlag = (flag?: boolean | null) => (flag ? 'Yes' : 'No');

/** Links get other parameters on each visit. */
const comparableUrl = (url?: string | null) =>
  (url ?? '').replace(/[?#].*$/, '').replace(/\/+$/, '');

function isNotableHeadcount(from: unknown, to: unknown) {
  if (typeof from !== 'number' || typeof to !== 'number') return false;
  return from ? Math.abs(to - from) / from >= NOTABLE_HEADCOUNT_CHANGE : to > 0;
}

/** Only the items that differ, as lists can be long. */
function listDifference(from: readonly string[], to: readonly string[]) {
  const without = (items: readonly string[], others: readonly string[]) => {
    const known = new Set(others.map(normalized));
    return items.filter((item) => !known.has(normalized(item))).join(', ');
  };
  return { from: without(from, to), to: without(to, from) };
}

/** Compares single values. What LinkedIn did not show is no change, as a save keeps it. */
function fieldChanges<Input extends object>(
  fields: readonly ChangeField<Input>[],
  record: { [Property in keyof Input]?: unknown } & { manualProperties?: readonly string[] },
  input: Input,
): CrmChange[] {
  const changes: CrmChange[] = [];

  for (const { property, label, important = false, format, items, compareBy } of fields) {
    const saved = record[property];
    const latest: unknown = input[property];
    if (latest === undefined || latest === null) continue;

    const isList = Array.isArray(latest) && !format;
    const itemTexts = items ?? ((value: unknown) => (value as string[] | null | undefined) ?? []);
    const { from, to } = isList
      ? listDifference(itemTexts(saved), itemTexts(latest))
      : {
          from: format ? format(saved) : String(saved ?? ''),
          to: format ? format(latest) : String(latest),
        };

    const isSame = compareBy ? compareBy(saved) === compareBy(latest) : isSameText(from, to);
    if (isSame) continue;

    changes.push({
      key: property,
      label,
      from,
      to,
      important: typeof important === 'function' ? important(saved, latest) : important,
      kept: record.manualProperties?.includes(property) ?? false,
    });
  }

  return changes;
}

const PERSON_FIELDS: readonly ChangeField<SaveCrmPersonInput>[] = [
  { property: 'currentTitle', label: 'Title', important: true },
  { property: 'firstName', label: 'First name' },
  { property: 'lastName', label: 'Last name' },
  { property: 'headline', label: 'Headline' },
  { property: 'location', label: 'Location' },
  { property: 'summary', label: 'Summary' },
  { property: 'skills', label: 'Skills' },
  { property: 'languages', label: 'Languages' },
  { property: 'isJobSeeker', label: 'Job seeker', format: formatFlag },
  { property: 'isOpenLink', label: 'Open Link', format: formatFlag },
  { property: 'isPremium', label: 'LinkedIn Premium', format: formatFlag },
  {
    property: 'connectionStatus',
    label: 'Connection status',
    important: true,
    format: formatConnectionStatus,
  },
  { property: 'connectionDegree', label: 'Connection degree', format: formatConnectionDegree },
  { property: 'linkedInConnections', label: 'Connections', format: formatCount },
  { property: 'sharedConnections', label: 'Connections shared with you', format: formatCount },
  { property: 'skillEndorsements', label: 'Skill endorsements', items: formatSkillEndorsements },
  {
    property: 'volunteerExperience',
    label: 'Volunteer experience',
    items: formatVolunteerExperience,
  },
  { property: 'profileUrl', label: 'LinkedIn URL', compareBy: comparableUrl },
];

const COMPANY_FIELDS: readonly ChangeField<SaveCrmCompanyInput>[] = [
  {
    property: 'employeeCount',
    label: 'Employees',
    important: isNotableHeadcount,
    format: formatCount,
  },
  { property: 'revenueRange', label: 'Revenue', important: true, format: formatRevenueRange },
  { property: 'headquarters', label: 'Headquarters', important: true },
  { property: 'name', label: 'Name' },
  { property: 'employeeCountRange', label: 'Company size' },
  { property: 'employeeGrowth', label: 'Employee growth', format: formatEmployeeGrowth },
  { property: 'decisionMakerCount', label: 'Decision makers', format: formatCount },
  { property: 'industry', label: 'Industry' },
  { property: 'location', label: 'Location' },
  { property: 'website', label: 'Website', compareBy: comparableUrl },
  { property: 'companyType', label: 'Company type' },
  { property: 'yearFounded', label: 'Year founded' },
  { property: 'specialties', label: 'Specialties' },
  { property: 'description', label: 'Description' },
  { property: 'profileUrl', label: 'LinkedIn URL', compareBy: comparableUrl },
];

type PositionValues = Omit<SaveCrmPersonPositionInput, 'linkedinPositionId'> | CrmPersonPosition;
type EducationValues = SaveCrmPersonEducationInput | CrmPersonEducation;

/** The saved values with the ones LinkedIn showed on top, as a save leaves them. */
function afterSave<Saved extends object, Latest extends object>(saved: Saved, latest: Latest) {
  const seen = Object.entries(latest).filter(([, value]) => value !== undefined);
  return { ...saved, ...Object.fromEntries(seen) } as Saved & Latest;
}

const joined = (separator: string, ...parts: (string | null | undefined)[]) =>
  parts.filter(Boolean).join(separator);

const positionText = ({ title, companyName }: PositionValues) =>
  joined(' at ', title, companyName) || 'Untitled job';

/** `Jan 2020 – Mar 2023`, or `Jan 2020 – now` for a current job. */
function periodText({ startYear, startMonth, endYear, endMonth, isCurrent }: PositionValues) {
  const start = formatMonth(startYear, startMonth);
  const end = isCurrent ? 'now' : formatMonth(endYear, endMonth);
  return joined(' – ', start, end);
}

const educationText = ({ degree, fieldsOfStudy, schoolName }: EducationValues) =>
  joined(' · ', schoolName, degree, fieldsOfStudy?.join(', ')) || 'Unnamed education';

/** Changes of one position that both the CRM and LinkedIn have. */
function positionChanges(saved: CrmPersonPosition, item: SaveCrmPersonPositionInput): CrmChange[] {
  const latest = afterSave(saved, item);
  const changes: CrmChange[] = [];
  const add = (name: string, label: string, from: string, to: string, important = false) =>
    changes.push({
      key: positionKey(item.linkedinPositionId, name),
      label,
      from,
      to,
      important,
      kept: false,
    });

  if (saved.isCurrent && !latest.isCurrent) {
    const ended = joined(' ', 'Ended', formatMonth(latest.endYear, latest.endMonth));
    add('status', 'Left a job', positionText(saved), ended, true);
  } else if (!saved.isCurrent && latest.isCurrent) {
    add('status', 'Job is current again', '', positionText(latest), true);
  } else if (!isSameText(periodText(saved), periodText(latest))) {
    add('period', `Dates of ${positionText(latest)}`, periodText(saved), periodText(latest));
  }

  if (!isSameText(saved.title, latest.title)) {
    const label = item.companyName ? `Job title at ${item.companyName}` : 'Job title';
    add('title', label, saved.title ?? '', latest.title ?? '', latest.isCurrent);
  }

  // A save replaces the company of a position even when LinkedIn lists none.
  const companyLabel = `Company of ${latest.title || 'a job'}`;
  if (!isSameText(saved.companyName, item.companyName)) {
    add('company', companyLabel, saved.companyName ?? '', item.companyName ?? '', latest.isCurrent);
  } else if ((saved.companyLinkedinUrn ?? '') !== (item.companyLinkedinUrn ?? '')) {
    add(
      'company-page',
      companyLabel,
      saved.companyLinkedinUrn ? `${saved.companyName ?? 'Company'} (previous LinkedIn page)` : '',
      item.companyLinkedinUrn ? `${item.companyName ?? 'Company'} (new LinkedIn page)` : '',
    );
  }

  if (!isSameText(saved.location, latest.location)) {
    add(
      'location',
      `Location of ${positionText(latest)}`,
      saved.location ?? '',
      latest.location ?? '',
    );
  }

  if (!isSameText(saved.description, latest.description)) {
    add(
      'description',
      `Description of ${positionText(latest)}`,
      saved.description ?? '',
      latest.description ?? '',
    );
  }

  return changes;
}

function allPositionChanges(record: SavedCrmPerson, input: SaveCrmPersonInput): CrmChange[] {
  if (!input.positions) return [];

  const saved = new Map(record.positions?.map((item) => [item.linkedinPositionId, item]));
  const changes = input.positions.flatMap((item): CrmChange[] => {
    const known = saved.get(item.linkedinPositionId);
    if (known) return positionChanges(known, item);

    return [
      {
        key: positionKey(item.linkedinPositionId, 'new'),
        label: item.isCurrent ? 'New job' : 'Past job added',
        from: '',
        to: joined(', ', positionText(item), periodText(item)),
        important: item.isCurrent,
        kept: false,
      },
    ];
  });

  // Search results list only some positions, so a save keeps the others then.
  if (input.positionsArePartial) return changes;

  const listed = new Set(input.positions.map((item) => item.linkedinPositionId));
  const removed = (record.positions ?? [])
    .filter((item) => !listed.has(item.linkedinPositionId))
    .map((item) => ({
      key: positionKey(item.linkedinPositionId, 'removed'),
      label: 'Job no longer on LinkedIn',
      from: joined(', ', positionText(item), periodText(item)),
      to: '',
      important: true,
      kept: false,
    }));

  return [...changes, ...removed];
}

function educationChanges(record: SavedCrmPerson, input: SaveCrmPersonInput): CrmChange[] {
  if (!input.educations) return [];

  const saved = new Map(record.educations?.map((item) => [item.linkedinEducationId, item]));
  const changes = input.educations.flatMap((item): CrmChange[] => {
    const known = saved.get(item.linkedinEducationId);
    const from = known ? educationText(known) : '';
    const to = educationText(known ? afterSave(known, item) : item);
    if (isSameText(from, to)) return [];

    return [
      {
        key: educationKey(item.linkedinEducationId),
        label: known ? 'Education' : 'Education added',
        from,
        to,
        important: false,
        kept: false,
      },
    ];
  });

  const listed = new Set(input.educations.map((item) => item.linkedinEducationId));
  const removed = (record.educations ?? [])
    .filter((item) => !listed.has(item.linkedinEducationId))
    .map((item) => ({
      key: educationKey(item.linkedinEducationId, 'removed'),
      label: 'Education no longer on LinkedIn',
      from: educationText(item),
      to: '',
      important: true,
      kept: false,
    }));

  return [...changes, ...removed];
}

/** A newer activity than the saved one; the API ignores older ones. */
function activityChanges(record: SavedCrmPerson, input: SaveCrmPersonInput): CrmChange[] {
  const { latestActivityAt, latestActivityType } = input;
  if (!latestActivityAt) return [];

  const isNewer =
    !record.latestActivityAt || Date.parse(latestActivityAt) > Date.parse(record.latestActivityAt);
  if (!isNewer) return [];

  return [
    {
      key: 'latestActivityAt',
      label: 'Latest activity',
      from: formatActivity(record.latestActivityType, record.latestActivityAt),
      to: formatActivity(latestActivityType, latestActivityAt),
      important: false,
      kept: false,
    },
  ];
}

/** What saving a lead again would change in the CRM, and what manual edits keep. */
export function getPersonChanges(record: SavedCrmPerson, input: SaveCrmPersonInput): CrmChange[] {
  // The API never takes a connected person back to a sent request.
  const isStepBack =
    record.connectionStatus === 'connected' && input.connectionStatus === 'connection_requested';
  const fields = fieldChanges(
    PERSON_FIELDS,
    record,
    isStepBack ? { ...input, connectionStatus: undefined } : input,
  );
  const title = fields.find((change) => change.key === 'currentTitle' && !change.kept);

  // The title usually changes along with a position, which already says so.
  const positions = allPositionChanges(record, input).map((change) => ({
    ...change,
    includesTitle:
      !!title &&
      change.key.endsWith('-title') &&
      isSameText(change.from, title.from) &&
      isSameText(change.to, title.to),
  }));
  const isTitleIncluded = positions.some((change) => change.includesTitle);

  return [
    ...positions,
    ...fields.filter((change) => change !== title || !isTitleIncluded),
    ...educationChanges(record, input),
    ...activityChanges(record, input),
  ];
}

/** What saving a company again would change in the CRM, and what manual edits keep. */
export function getCompanyChanges(
  record: SavedCrmCompany,
  input: SaveCrmCompanyInput,
): CrmChange[] {
  // The page belongs to a company that was merged into this one; saving it
  // leaves the values of the merged company as they are.
  if (record.linkedinUrn !== input.linkedinUrn) return [];

  return fieldChanges(COMPANY_FIELDS, record, input);
}
