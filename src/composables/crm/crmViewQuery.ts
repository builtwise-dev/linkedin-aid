export interface CrmViewField {
  id: string;
  key: string;
  label: string;
  type: string;
  options?: string | null;
  /** Values can be shown but not edited from the view. */
  readonly?: boolean;
  /** An empty value is not allowed, so editors do not offer to clear it. */
  required?: boolean;
  /** Relationship fields: key of the object the field points at. */
  relatedObjectKey?: string | null;
  /** Tags fields: the group the field is limited to, if any. */
  tagGroupId?: string | null;
  tagGroupName?: string | null;
  /** Tags fields: every tag in the workspace. Record values are tag names. */
  tags?: Array<{ id: string; name: string; color: string; groupId?: string | null }>;
}

export type CrmViewRecord = Record<string, unknown>;

/** A linked record as views show it: its name with a photo or logo. */
export interface CrmRelatedRecord {
  name: string;
  image?: string | null;
}

/**
 * View record property with the linked records per field key. The fields
 * themselves hold only names, which views filter, sort and search by. Field
 * keys never start with `$`.
 */
export const RELATED_RECORDS = '$related';

/**
 * View record property with ready texts per field key, for values that views
 * filter and sort by a number but show in more detail.
 */
export const FORMATTED_VALUES = '$formatted';

/** View record property with the keys of the fields a member edited by hand. */
export const MANUAL_FIELDS = '$manual';

/** Objects whose records have an image, with the icon for records without one. */
const recordIcons: Record<string, string> = {
  people: 'mdi-account-outline',
  companies: 'mdi-domain',
};

/** The icon of the records a field points at; none when they have no images. */
export function relatedRecordIcon(field: Pick<CrmViewField, 'relatedObjectKey'>) {
  return field.relatedObjectKey ? recordIcons[field.relatedObjectKey] : undefined;
}

export type CrmFilterConjunction = 'and' | 'or';

export type CrmFilterOperator =
  | 'contains'
  | 'not_contains'
  | 'is'
  | 'is_not'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'between'
  | 'before'
  | 'after'
  | 'is_empty'
  | 'is_not_empty';

export interface CrmFilterRule {
  id: string;
  field: string;
  operator: CrmFilterOperator;
  value: string;
}

export interface CrmSortRule {
  id: string;
  field: string;
  direction: 'asc' | 'desc';
}

export interface CrmFieldOption {
  title: string;
  value: string;
  /** Heading the option is listed under; options of a group follow each other. */
  group?: string;
  /** Photo or logo of the record the option stands for. */
  image?: string | null;
}

export type CrmFieldKind = 'text' | 'number' | 'date' | 'select' | 'boolean';

const valuelessOperators: CrmFilterOperator[] = ['is_empty', 'is_not_empty'];

const operatorLabels: Record<CrmFilterOperator, string> = {
  contains: 'contains',
  not_contains: 'does not contain',
  is: 'is',
  is_not: 'is not',
  gt: '>',
  gte: '≥',
  lt: '<',
  lte: '≤',
  between: 'is between',
  before: 'is before',
  after: 'is after',
  is_empty: 'is empty',
  is_not_empty: 'is not empty',
};

const operatorsByKind: Record<CrmFieldKind, CrmFilterOperator[]> = {
  text: ['contains', 'not_contains', 'is', 'is_not', 'is_empty', 'is_not_empty'],
  number: ['is', 'is_not', 'gt', 'gte', 'lt', 'lte', 'is_empty', 'is_not_empty'],
  date: ['is', 'between', 'before', 'after', 'is_empty', 'is_not_empty'],
  select: ['is', 'is_not', 'is_empty', 'is_not_empty'],
  boolean: ['is'],
};

/** The value of a `between` rule: both days included, as `YYYY-MM-DD/YYYY-MM-DD`. */
export function createDateRange(start: string, end: string) {
  return `${start}/${end}`;
}

/** The first and last day of a `between` rule's value; none when it is not a range. */
export function parseDateRange(value: string): [string, string] | null {
  const [start, end] = value.split('/');
  return start && end ? [start, end] : null;
}

export function createRuleId() {
  return Math.random().toString(36).slice(2, 10);
}

export function fieldKind(field: CrmViewField | undefined): CrmFieldKind {
  switch (field?.type) {
    case 'number':
    case 'currency':
    case 'rating':
      return 'number';

    case 'date':
    case 'date_time':
      return 'date';

    case 'single_select':
    case 'status':
      return 'select';

    case 'checkbox':
    case 'boolean':
      return 'boolean';

    default:
      return 'text';
  }
}

export function operatorsFor(field: CrmViewField | undefined) {
  return operatorsByKind[fieldKind(field)].map((value) => ({
    title: operatorLabels[value],
    value,
  }));
}

export function operatorNeedsValue(operator: CrmFilterOperator) {
  return !valuelessOperators.includes(operator);
}

export function fieldOptions(field: Pick<CrmViewField, 'options'> | undefined): CrmFieldOption[] {
  if (!field?.options) return [];

  try {
    const options = JSON.parse(field.options) as Array<
      string | { label?: string; value?: string; group?: string; image?: string | null }
    >;
    if (!Array.isArray(options)) return [];

    return options.map((option) =>
      typeof option === 'string'
        ? { title: option, value: option }
        : {
            title: option.label ?? option.value ?? '',
            value: option.value ?? option.label ?? '',
            ...(option.group && { group: option.group }),
            ...(option.image && { image: option.image }),
          },
    );
  } catch {
    return [];
  }
}

/** A new filter rule for the field, with the field's first operator. */
export function createFilterRule(field: CrmViewField): CrmFilterRule {
  return {
    id: createRuleId(),
    field: field.key,
    operator: operatorsFor(field)[0].value,
    value: fieldKind(field) === 'boolean' ? 'true' : '',
  };
}

export function isFilterRuleComplete(rule: CrmFilterRule) {
  return Boolean(rule.field) && (!operatorNeedsValue(rule.operator) || rule.value !== '');
}

function isEmptyValue(value: unknown) {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

function textValue(value: unknown): string {
  if (Array.isArray(value)) return value.map(textValue).join(', ');
  if (typeof value === 'object' && value !== null) return JSON.stringify(value);
  return String(value ?? '');
}

/** A plain calendar day ("2026-12-15") is read as that day in every time zone. */
function toLocalDate(value: unknown) {
  const text = String(value ?? '');
  const day = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const date = day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(text);

  return Number.isNaN(date.getTime()) ? null : date;
}

function dayKey(value: unknown) {
  const date = toLocalDate(value);
  if (!date) return null;

  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

/** Whether a date falls on a day of the range, both ends included. An empty range has no limits. */
export function isInDateRange(value: unknown, range: string) {
  if (!range) return true;

  const day = dayKey(value);
  const [start, end] = (parseDateRange(range) ?? []).map(dayKey);
  if (day === null || start == null || end == null) return false;

  return day >= start && day <= end;
}

function matchesRule(record: CrmViewRecord, rule: CrmFilterRule, field: CrmViewField | undefined) {
  const value = record[rule.field];

  if (rule.operator === 'is_empty') return isEmptyValue(value);
  if (rule.operator === 'is_not_empty') return !isEmptyValue(value);

  const kind = fieldKind(field);

  if (kind === 'number') {
    const left = Number(value);
    const right = Number(rule.value);
    if (isEmptyValue(value) || Number.isNaN(left) || Number.isNaN(right)) {
      return rule.operator === 'is_not';
    }

    switch (rule.operator) {
      case 'is':
        return left === right;
      case 'is_not':
        return left !== right;
      case 'gt':
        return left > right;
      case 'gte':
        return left >= right;
      case 'lt':
        return left < right;
      case 'lte':
        return left <= right;
      default:
        return true;
    }
  }

  if (kind === 'date') {
    if (rule.operator === 'between') return isInDateRange(value, rule.value);

    const left = dayKey(value);
    const right = dayKey(rule.value);
    if (left === null || right === null) return false;

    switch (rule.operator) {
      case 'is':
        return left === right;
      case 'before':
        return left < right;
      case 'after':
        return left > right;
      default:
        return true;
    }
  }

  if (kind === 'boolean') {
    return Boolean(value) === (rule.value === 'true');
  }

  const left = textValue(value).toLocaleLowerCase();
  const right = rule.value.trim().toLocaleLowerCase();

  switch (rule.operator) {
    case 'contains':
      return left.includes(right);
    case 'not_contains':
      return !left.includes(right);
    case 'is':
      return left === right;
    case 'is_not':
      return left !== right;
    default:
      return true;
  }
}

/** Whether a record passes the view's filter rules, joined by the conjunction. */
export function matchesFilterRules(
  record: CrmViewRecord,
  rules: CrmFilterRule[],
  conjunction: CrmFilterConjunction,
  fieldByKey: Map<string, CrmViewField>,
) {
  const activeRules = rules.filter(isFilterRuleComplete);
  if (!activeRules.length) return true;

  const matches = (rule: CrmFilterRule) => matchesRule(record, rule, fieldByKey.get(rule.field));

  return conjunction === 'and' ? activeRules.every(matches) : activeRules.some(matches);
}

/** Whether any of the values contains the search term, ignoring case. */
export function matchesSearch(value: unknown, term: string) {
  return textValue(value).toLocaleLowerCase().includes(term.trim().toLocaleLowerCase());
}

function comparable(value: unknown, kind: CrmFieldKind): string | number | null {
  if (isEmptyValue(value)) return null;

  if (kind === 'number') {
    const number = Number(value);
    return Number.isNaN(number) ? null : number;
  }

  if (kind === 'date') {
    const time = Date.parse(String(value));
    return Number.isNaN(time) ? null : time;
  }

  if (kind === 'boolean') return value ? 1 : 0;

  return textValue(value).toLocaleLowerCase();
}

/**
 * The value a field sorts by, or `undefined` when it has none: empty values,
 * numbers that are not numbers and dates that are not dates.
 */
export function sortableValue(value: unknown, field: CrmViewField | undefined) {
  return comparable(value, fieldKind(field)) ?? undefined;
}

/** Compares two values of a field that both have a sortable value, in ascending order. */
export function compareFieldValues(left: unknown, right: unknown, field: CrmViewField | undefined) {
  const kind = fieldKind(field);
  const leftValue = comparable(left, kind);
  const rightValue = comparable(right, kind);

  if (leftValue === rightValue) return 0;
  if (leftValue === null) return 1;
  if (rightValue === null) return -1;

  return typeof leftValue === 'number' && typeof rightValue === 'number'
    ? leftValue - rightValue
    : String(leftValue).localeCompare(String(rightValue), undefined, { numeric: true });
}

/** Whether a member's edit replaced the LinkedIn value of the field. */
export function isEditedByHand(record: CrmViewRecord, field: Pick<CrmViewField, 'key'>) {
  return ((record[MANUAL_FIELDS] ?? []) as string[]).includes(field.key);
}

/** The linked records a field shows with an image, or none when it shows plain text. */
export function relatedRecords(record: CrmViewRecord, field: CrmViewField): CrmRelatedRecord[] {
  if (!relatedRecordIcon(field)) return [];

  const related = record[RELATED_RECORDS] as Record<string, CrmRelatedRecord[]> | undefined;
  if (related?.[field.key]) return related[field.key];

  // Fields edited as a select hold the ID of the chosen record.
  const option = fieldOptions(field).find((item) => item.value === record[field.key]);
  return option ? [{ name: option.title, image: option.image }] : [];
}

export function formatFieldValue(value: unknown, field: CrmViewField): string {
  if (isEmptyValue(value)) return '—';

  const kind = fieldKind(field);

  if (kind === 'select') {
    const option = fieldOptions(field).find((item) => item.value === String(value));
    return option?.title || String(value);
  }

  if (field.type === 'multi_select' && Array.isArray(value)) {
    const options = fieldOptions(field);
    return value
      .map((item) => options.find((option) => option.value === item)?.title ?? textValue(item))
      .join(', ');
  }

  if (kind === 'date') {
    const date = toLocalDate(value);
    if (!date) return String(value);

    return field.type === 'date' ? date.toLocaleDateString() : date.toLocaleString();
  }

  if (kind === 'boolean') return value ? 'Yes' : 'No';

  return textValue(value);
}

/** The text a view shows for a field of a record. */
export function formatRecordField(record: CrmViewRecord, field: CrmViewField): string {
  const texts = record[FORMATTED_VALUES] as Record<string, string> | undefined;
  return texts?.[field.key] || formatFieldValue(record[field.key], field);
}
