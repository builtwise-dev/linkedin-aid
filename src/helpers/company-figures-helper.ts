import type { OptionalDeepReadonly } from '@/types/common';
import type {
  EmployeeGrowthPercentage,
  RevenueRange,
} from '@/types/linkedin/company/salesApiCompanies';

/** Estimated revenue in full units of the currency. */
export interface CompanyRevenueRange {
  min?: number | null;
  max?: number | null;
  currency: string;
}

/** Change of the employee count over one period, named as LinkedIn does. */
export interface CompanyEmployeeGrowth {
  timespan: string;
  percentage: number;
}

const REVENUE_UNITS: Record<string, number> = {
  THOUSAND: 1e3,
  MILLION: 1e6,
  BILLION: 1e9,
  TRILLION: 1e12,
};

const COUNT_UNITS: Record<string, number> = { K: 1e3, M: 1e6, B: 1e9 };

const NUMBER_WORDS: Record<string, number> = {
  ONE: 1,
  TWO: 2,
  THREE: 3,
  FOUR: 4,
  FIVE: 5,
  SIX: 6,
  NINE: 9,
  TWELVE: 12,
  EIGHTEEN: 18,
};

const compactNumber = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/** `{ amount: 5, unit: 'MILLION' }` → `5000000`; an unknown unit gives nothing. */
function fullAmount(revenue?: OptionalDeepReadonly<RevenueRange['estimatedMinRevenue']> | null) {
  const factor = REVENUE_UNITS[revenue?.unit?.toUpperCase() ?? ''];
  if (!factor || !isNumber(revenue?.amount) || revenue.amount < 0) return undefined;

  return Math.round(revenue.amount * factor);
}

export function parseRevenueRange(
  range?: OptionalDeepReadonly<RevenueRange> | null,
): CompanyRevenueRange | undefined {
  const lowest = range?.estimatedMinRevenue;
  const highest = range?.estimatedMaxRevenue;
  const currency = (lowest?.currencyCode || highest?.currencyCode)?.toUpperCase();
  const min = fullAmount(lowest);
  const max = fullAmount(highest);

  if (!currency || !/^[A-Z]{3}$/.test(currency)) return undefined;
  if (min === undefined && max === undefined) return undefined;

  return { min, max, currency };
}

export function parseEmployeeGrowth(
  growth?: OptionalDeepReadonly<EmployeeGrowthPercentage[]> | null,
): CompanyEmployeeGrowth[] | undefined {
  if (!Array.isArray(growth)) return undefined;

  return growth
    .filter((item) => item?.timespan && isNumber(item.percentage))
    .map(({ timespan, percentage }) => ({ timespan: timespan.slice(0, 50), percentage }))
    .slice(0, 10);
}

/** `93` → `93`, `2,500+` → `2500`, `1.2K+` → `1200`: at least that many. */
export function parseDisplayCount(count?: string | null) {
  const match = count?.trim().match(/^(\d[\d.,\s]*)([KMB])?\+?$/i);
  if (!match) return undefined;

  const [, digits, unit] = match;
  return unit
    ? Math.round(Number(digits.trim().replace(',', '.')) * COUNT_UNITS[unit.toUpperCase()]) ||
        undefined
    : Number(digits.replace(/\D/g, ''));
}

/** `USD 1M – 5M`; with only one end known, `USD 1M+` or `up to USD 5M`. */
export function formatRevenueRange(range?: CompanyRevenueRange | null) {
  if (!range) return '';

  const { min, max, currency } = range;
  if (isNumber(min) && isNumber(max)) {
    return min === max
      ? `${currency} ${compactNumber.format(min)}`
      : `${currency} ${compactNumber.format(min)} – ${compactNumber.format(max)}`;
  }
  if (isNumber(min)) return `${currency} ${compactNumber.format(min)}+`;
  return isNumber(max) ? `up to ${currency} ${compactNumber.format(max)}` : '';
}

/** `SIX_MONTHS` → `6`, `ONE_YEAR` → `12`. */
function timespanMonths(timespan: string) {
  const match = timespan.toUpperCase().match(/(\d+|[A-Z]+)[_\s]*(MONTH|YEAR)/);
  if (!match) return undefined;

  const count = Number(match[1]) || NUMBER_WORDS[match[1]];
  return count && count * (match[2] === 'YEAR' ? 12 : 1);
}

function timespanLabel(timespan: string) {
  const months = timespanMonths(timespan);
  if (!months) return timespan.replace(/_/g, ' ').toLowerCase();

  return months % 12 ? `${months} mo` : `${months / 12} yr`;
}

/** The yearly growth first, else that of the longest period; the others follow. */
function sortedGrowth(growth: readonly CompanyEmployeeGrowth[]) {
  const rank = ({ timespan }: CompanyEmployeeGrowth) => {
    const months = timespanMonths(timespan) ?? 0;
    return months === 12 ? Infinity : months;
  };
  return [...growth].sort((left, right) => {
    const difference = rank(right) - rank(left);
    return Number.isNaN(difference) ? 0 : difference;
  });
}

/** The growth that companies are compared by. */
export function mainEmployeeGrowth(growth?: readonly CompanyEmployeeGrowth[] | null) {
  return growth?.length ? sortedGrowth(growth)[0].percentage : null;
}

/** `+12% (1 yr), +30% (2 yr), -1% (6 mo)`. */
export function formatEmployeeGrowth(growth?: readonly CompanyEmployeeGrowth[] | null) {
  return sortedGrowth(growth ?? [])
    .map(({ timespan, percentage }) => {
      const rounded = Math.round(percentage * 10) / 10;
      return `${rounded > 0 ? '+' : ''}${rounded}% (${timespanLabel(timespan)})`;
    })
    .join(', ');
}
