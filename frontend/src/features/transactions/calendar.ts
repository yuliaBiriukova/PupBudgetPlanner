import dayjs from 'dayjs';
import { addDays, mondayOf, today } from './days';

/** The spending calendar's heat (F-020, variant 5): none, then four steps of red. */
export type Heat = 0 | 1 | 2 | 3 | 4;

/**
 * Each day as deep a red as what it cost, by the month's quarters: the cheapest quarter of the days with spending is
 * 1, the dearest 4, so one rent day doesn't wash the rest out (variant 5's review).
 */
export function heatOf(spentByDay: ReadonlyMap<string, number>): (spent: number) => Heat {
  const sorted = [...spentByDay.values()].filter((spent) => spent > 0).sort((a, b) => a - b);
  return (spent) =>
    spent > 0
      ? ((1 + Math.min(3, Math.floor((sorted.indexOf(spent) / sorted.length) * 4))) as Heat)
      : 0;
}

/**
 * The open calendar's days for a month (`2026-10`): whole weeks, from the Monday before its 1st to the Sunday after
 * its last day, the neighbour months' days included (I-036).
 */
export function monthGrid(month: string): string[] {
  const first = `${month}-01`;
  const start = mondayOf(first);
  const end = addDays(mondayOf(dayjs(first).endOf('month').format('YYYY-MM-DD')), 6);
  return Array.from({ length: dayjs(end).diff(dayjs(start), 'day') + 1 }, (_, i) =>
    addDays(start, i),
  );
}

/** A day of another month than the one on show: drawn as its date only, a tap opens its month (I-036). */
export function isOutside(month: string, day: string): boolean {
  return !day.startsWith(month);
}

/**
 * The day the folded calendar's week shows: the picked one, else today in this month, else the month's latest day
 * with transactions, else its last day.
 */
export function foldDayOf(
  month: string,
  picked: string | undefined,
  daysWithTransactions: readonly string[],
  now: string = today(),
): string {
  if (picked) return picked;
  if (now.startsWith(month)) return now;
  const latest = [...daysWithTransactions]
    .filter((day) => day.startsWith(month))
    .sort()
    .at(-1);
  return latest ?? dayjs(`${month}-01`).endOf('month').format('YYYY-MM-DD');
}

/** A share of the period's spending as the bars write it: `33%`, `<1%`. */
export function shareText(amount: number, sum: number): string {
  if (sum <= 0) return '0%';
  const share = (amount / sum) * 100;
  return share < 1 ? '<1%' : `${String(Math.round(share))}%`;
}

/** The calendar's short amounts: `455`, `2 338`, `19k` from ten thousand. */
export function shortAmount(value: number): string {
  const whole = Math.round(value);
  return whole >= 10000
    ? `${String(Math.round(whole / 1000))}k`
    : String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}
