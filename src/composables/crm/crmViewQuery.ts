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
}

export type CrmViewRecord = Record<string, unknown>;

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
  before: 'is before',
  after: 'is after',
  is_empty: 'is empty',
  is_not_empty: 'is not empty',
};

const operatorsByKind: Record<CrmFieldKind, CrmFilterOperator[]> = {
  text: ['contains', 'not_contains', 'is', 'is_not', 'is_empty', 'is_not_empty'],
  number: ['is', 'is_not', 'gt', 'gte', 'lt', 'lte', 'is_empty', 'is_not_empty'],
  date: ['is', 'before', 'after', 'is_empty', 'is_not_empty'],
  select: ['is', 'is_not', 'is_empty', 'is_not_empty'],
  boolean: ['is'],
};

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

export function fieldOptions(field: CrmViewField | undefined): CrmFieldOption[] {
  if (!field?.options) return [];

  try {
    const options = JSON.parse(field.options) as Array<string | { label?: string; value?: string }>;
    if (!Array.isArray(options)) return [];

    return options.map((option) =>
      typeof option === 'string'
        ? { title: option, value: option }
        : {
            title: option.label ?? option.value ?? '',
            value: option.value ?? option.label ?? '',
          },
    );
  } catch {
    return [];
  }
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

function dayKey(value: unknown) {
  const time = Date.parse(String(value ?? ''));
  if (Number.isNaN(time)) return null;
  const date = new Date(time);
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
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

export function filterRecords(
  records: CrmViewRecord[],
  rules: CrmFilterRule[],
  conjunction: CrmFilterConjunction,
  fields: CrmViewField[],
) {
  const activeRules = rules.filter(isFilterRuleComplete);
  if (!activeRules.length) return records;

  const fieldByKey = new Map(fields.map((field) => [field.key, field]));

  return records.filter((record) => {
    const results = activeRules.map((rule) =>
      matchesRule(record, rule, fieldByKey.get(rule.field)),
    );
    return conjunction === 'and' ? results.every(Boolean) : results.some(Boolean);
  });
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

export function sortRecords(
  records: CrmViewRecord[],
  rules: CrmSortRule[],
  fields: CrmViewField[],
) {
  const activeRules = rules.filter((rule) => rule.field);
  if (!activeRules.length) return records;

  const fieldByKey = new Map(fields.map((field) => [field.key, field]));

  return [...records].sort((left, right) => {
    for (const rule of activeRules) {
      const kind = fieldKind(fieldByKey.get(rule.field));
      const leftValue = comparable(left[rule.field], kind);
      const rightValue = comparable(right[rule.field], kind);

      if (leftValue === rightValue) continue;

      // Empty values always go last, whatever the direction.
      if (leftValue === null) return 1;
      if (rightValue === null) return -1;

      const result =
        typeof leftValue === 'number' && typeof rightValue === 'number'
          ? leftValue - rightValue
          : String(leftValue).localeCompare(String(rightValue), undefined, { numeric: true });

      if (result !== 0) return rule.direction === 'asc' ? result : -result;
    }

    return 0;
  });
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
    // A plain calendar day ("2026-12-15") is shown as that day in every time zone.
    const day = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const date = day
      ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]))
      : new Date(String(value));
    if (Number.isNaN(date.getTime())) return String(value);
    return field.type === 'date' ? date.toLocaleDateString() : date.toLocaleString();
  }

  if (kind === 'boolean') return value ? 'Yes' : 'No';

  return textValue(value);
}
