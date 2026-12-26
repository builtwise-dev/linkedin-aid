import type { SaveCrmCompanyInput, SavedCrmCompany } from '@/composables/crm/useCrmCompanies';
import type {
  SaveCrmPersonEducationInput,
  SaveCrmPersonInput,
  SaveCrmPersonPositionInput,
  SavedCrmPerson,
} from '@/composables/crm/useCrmPeople';
import {
  educationKey,
  getCompanyChanges,
  getPersonChanges,
  positionKey,
  type CrmChange,
} from '@/helpers/crm-changes-helper';
import type { CrmPersonEducation, CrmPersonPosition } from '@/types/crm/data';

type SkippedKeys = ReadonlySet<string>;

/** Changes a member left out. Manual edits are no choice: the API keeps them anyway. */
function skippedKeys(changes: readonly CrmChange[], selectedKeys: readonly string[]): SkippedKeys {
  const selected = new Set(selectedKeys);
  return new Set(
    changes.filter(({ key, kept }) => !kept && !selected.has(key)).map(({ key }) => key),
  );
}

/** A save keeps the values of omitted properties. */
function withoutSkipped<Input extends object>(input: Input, skipped: SkippedKeys): Input {
  return Object.fromEntries(
    Object.entries(input).filter(([property]) => !skipped.has(property)),
  ) as Input;
}

/** Puts items back where the CRM has them. */
function withKeptItems<Item, Saved>(
  items: readonly Item[],
  saved: readonly Saved[],
  isKept: (item: Saved) => boolean,
  toItem: (item: Saved) => Item,
) {
  const result = [...items];
  saved.forEach((item, index) => {
    if (isKept(item)) result.splice(index, 0, toItem(item));
  });
  return result;
}

const savedPositionCompany = (saved: CrmPersonPosition) => ({
  // A save clears the company of a position that comes without one.
  companyName: saved.companyName ?? undefined,
  companyLinkedinUrn: saved.companyLinkedinUrn ?? undefined,
});

/** A position with the saved values in place of the skipped changes. */
function selectedPosition(
  item: SaveCrmPersonPositionInput,
  saved: CrmPersonPosition,
  skipped: SkippedKeys,
): SaveCrmPersonPositionInput {
  const isSkipped = (name: string) => skipped.has(positionKey(item.linkedinPositionId, name));
  const result = { ...item };

  if (isSkipped('title')) delete result.title;
  if (isSkipped('location')) delete result.location;
  if (isSkipped('description')) delete result.description;

  if (isSkipped('status')) result.isCurrent = saved.isCurrent;
  if (isSkipped('status') || isSkipped('period')) {
    delete result.startYear;
    delete result.startMonth;
    delete result.endYear;
    delete result.endMonth;
  }

  if (isSkipped('company') || isSkipped('company-page')) {
    Object.assign(result, savedPositionCompany(saved));
    delete result.companyPageName;
    delete result.companyLogoUrl;
    delete result.companyDetails;
  }

  return result;
}

function selectedPositions(
  record: SavedCrmPerson,
  positions: readonly SaveCrmPersonPositionInput[],
  skipped: SkippedKeys,
) {
  const savedPositions = record.positions ?? [];
  const known = new Map(savedPositions.map((item) => [item.linkedinPositionId, item]));

  const listed = positions
    .filter((item) => !skipped.has(positionKey(item.linkedinPositionId, 'new')))
    .map((item) => {
      const saved = known.get(item.linkedinPositionId);
      return saved ? selectedPosition(item, saved, skipped) : item;
    });

  // The API removes positions that are missing from the list.
  return withKeptItems(
    listed,
    savedPositions,
    (saved) => skipped.has(positionKey(saved.linkedinPositionId, 'removed')),
    (saved): SaveCrmPersonPositionInput => ({
      linkedinPositionId: saved.linkedinPositionId,
      ...savedPositionCompany(saved),
      isCurrent: saved.isCurrent,
    }),
  );
}

/** The company LinkedIn shows first, unless its position was left out: then the primary one stays. */
function mainCompany(
  record: SavedCrmPerson,
  input: SaveCrmPersonInput,
  positions: readonly SaveCrmPersonPositionInput[],
) {
  const { currentCompanyName, currentCompanyLinkedinUrn } = input;
  const isListed = positions.some(
    (item) =>
      item.isCurrent &&
      (currentCompanyLinkedinUrn
        ? item.companyLinkedinUrn === currentCompanyLinkedinUrn
        : item.companyName === currentCompanyName),
  );
  if (isListed) return { currentCompanyName, currentCompanyLinkedinUrn };

  const primaryId = record.companyRelationships?.find((item) => item.isPrimary)?.companyId;
  const primary = record.positions?.find(
    (item) => item.isCurrent && primaryId && item.companyId === primaryId,
  );
  return {
    currentCompanyName: primary?.companyName ?? undefined,
    currentCompanyLinkedinUrn: primary?.companyLinkedinUrn ?? undefined,
  };
}

function selectedEducations(
  record: SavedCrmPerson,
  educations: readonly SaveCrmPersonEducationInput[],
  skipped: SkippedKeys,
) {
  const savedEducations = record.educations ?? [];
  const known = new Map(savedEducations.map((item) => [item.linkedinEducationId, item]));

  // Omitted values stay, apart from the fields of study.
  const unchanged = (saved: CrmPersonEducation): SaveCrmPersonEducationInput => ({
    linkedinEducationId: saved.linkedinEducationId,
    fieldsOfStudy: [...saved.fieldsOfStudy],
  });

  const listed = educations.flatMap((item) => {
    if (!skipped.has(educationKey(item.linkedinEducationId))) return [item];

    const saved = known.get(item.linkedinEducationId);
    return saved ? [unchanged(saved)] : [];
  });

  // The API removes educations that are missing from the list.
  return withKeptItems(
    listed,
    savedEducations,
    (saved) => skipped.has(educationKey(saved.linkedinEducationId, 'removed')),
    unchanged,
  );
}

/** Reduces the save of a lead to the selected changes; everything else stays as it is saved. */
export function selectPersonChanges(
  record: SavedCrmPerson,
  input: SaveCrmPersonInput,
  selectedKeys: readonly string[],
): SaveCrmPersonInput {
  const changes = getPersonChanges(record, input);
  const skipped = skippedKeys(changes, selectedKeys);
  if (!skipped.size) return input;

  const result = withoutSkipped(input, skipped);

  // The title goes along with the position change that stands for it.
  const titleChanges = changes.filter((change) => change.includesTitle);
  if (titleChanges.length && titleChanges.every(({ key }) => skipped.has(key))) {
    delete result.currentTitle;
  }

  const positionChanges = changes.filter(({ key }) => key.startsWith('position-'));
  if (input.positions && positionChanges.some(({ key }) => skipped.has(key))) {
    if (positionChanges.every(({ key }) => skipped.has(key))) {
      // Without positions the API would link the current company by itself.
      delete result.positions;
      delete result.positionsArePartial;
      delete result.currentCompanyName;
      delete result.currentCompanyLinkedinUrn;
    } else {
      result.positions = selectedPositions(record, input.positions, skipped);
      Object.assign(result, mainCompany(record, input, result.positions));
    }
  }

  if (input.educations) {
    result.educations = selectedEducations(record, input.educations, skipped);
  }

  return result;
}

/** Reduces the save of a company to the selected changes; everything else stays as it is saved. */
export function selectCompanyChanges(
  record: SavedCrmCompany,
  input: SaveCrmCompanyInput,
  selectedKeys: readonly string[],
): SaveCrmCompanyInput {
  const skipped = skippedKeys(getCompanyChanges(record, input), selectedKeys);

  return {
    ...withoutSkipped(input, skipped),
    // The API requires a name.
    name: skipped.has('name') ? record.name : input.name,
  };
}
