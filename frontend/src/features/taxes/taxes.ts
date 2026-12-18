import { monthName, shiftMonth } from '../budget/budget';
import { formatMoney } from '../../shared/format/money';
import type { TaxDue, TaxPaid } from './taxesApi';

/**
 * ЄСВ a month by year (22% of the minimum wage), as the API's UkrainianPreset keeps it (F-039): the latest known year's
 * sum holds for the years after it.
 */
export const ESV_BY_YEAR: Readonly<Record<number, number>> = { 2026: 1902, 2027: 2100 };

/** ЄСВ a month in this year. */
export function esvIn(year: number): number {
  const known = Object.keys(ESV_BY_YEAR)
    .map(Number)
    .filter((item) => item <= year)
    .sort((a, b) => b - a);
  return ESV_BY_YEAR[known[0] ?? 2026] ?? 0;
}

/** Hryvnias, as the taxes are counted (ADR 0046). */
export const uah = (value: number) => formatMoney(value, 'UAH');

/** The last month (`2026-12`) of the quarter or the month a date (`2026-11-05`) is in, for a tax paid that way. */
export function periodEnd(paid: TaxPaid, date: string): string {
  const month = date.slice(0, 7);
  if (paid === 'Month') return month;
  const inQuarter = (Number(month.slice(5, 7)) - 1) % 3;
  return shiftMonth(month, 2 - inQuarter);
}

/** The due date (`2027-02-19`) of a period ending in `lastMonth`: the day, clamped to the month's last day. */
export function dueDateOf(due: TaxDue, lastMonth: string): string {
  const month = shiftMonth(lastMonth, due.monthsAfter);
  const days = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  return `${month}-${String(Math.min(due.day, days)).padStart(2, '0')}`;
}

/** "20 January". */
export const dayName = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });

/** "Oct–Dec 2026" for a quarter (its first day, `2026-10-01`). */
export function quarterName(quarter: string): string {
  const first = quarter.slice(0, 7);
  return `${monthName(first, 'short')}–${monthName(shiftMonth(first, 2), 'short')} ${quarter.slice(0, 4)}`;
}

/** The quarter (its first day) a date is in. */
export function quarterOf(date: string): string {
  const month = Number(date.slice(5, 7));
  return `${date.slice(0, 4)}-${String(Math.floor((month - 1) / 3) * 3 + 1).padStart(2, '0')}-01`;
}
