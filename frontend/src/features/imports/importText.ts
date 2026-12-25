import type { TFunction } from 'i18next';
import { formatDate } from '../../shared/format/date';
import { monthName } from '../budget/budget';
import { ImportRefused, type MonthByHand, type SkippedCell } from './importsApi';

const LIST = new Intl.ListFormat('en', { type: 'conjunction' });

/** "2025 and 2026". */
export const yearsText = (years: readonly number[]) => LIST.format(years.map(String));

/** "Mar". */
export const shortMonth = (year: number, month: number) =>
  monthName(`${String(year)}-${String(month).padStart(2, '0')}`, 'short');

/** "imported today" or "imported 23 Dec 2026". */
export function importedOn(t: TFunction, createdAt: string, now = new Date()) {
  const date = formatDate(createdAt);
  return date === formatDate(now) ? t('imports.today') : t('imports.on', { date });
}

/** Why the file, or its import, didn't go through. */
export function problemText(t: TFunction, error: Error, file: string): string {
  if (!(error instanceof ImportRefused)) return t('imports.problems.unknown');
  const { kind, sheet, row, value, years, skipped } = error.problem;
  const where = { file, sheet: sheet ?? '', row: row ?? 0, value: value ?? '' };
  if (kind === 'AlreadyImported')
    return t('imports.problems.AlreadyImported', {
      count: years?.length ?? 1,
      years: yearsText(years ?? []),
    });
  if (kind === 'AllSkipped')
    return [t('imports.problems.AllSkipped', where), skipped && skippedText(t, skipped)]
      .filter(Boolean)
      .join(' ');
  if (kind === 'Currency' && !value) return t('imports.problems.noCurrency', where);
  if (kind === 'WrongCategory' && !value) return t('imports.problems.categoriesChanged');
  return t(`imports.problems.${kind}`, where);
}

/** "Clothing in Mar 2025 has “?” in it, not a number." */
export const skippedText = (t: TFunction, cell: SkippedCell) =>
  t(`imports.skipped.${cell.reason}`, {
    category: cell.category,
    month: `${shortMonth(cell.year, cell.month)} ${String(cell.year)}`,
    value: cell.value,
  });

/** The months of one year that have transactions added by hand. */
export function byHandText(t: TFunction, year: number, months: readonly MonthByHand[]) {
  const names = LIST.format(months.map(({ month }) => shortMonth(year, month)));
  const count = months.reduce((sum, month) => sum + month.transactions, 0);
  return months.length === 1
    ? t('imports.byHandOne', { count, month: `${names} ${String(year)}` })
    : t('imports.byHandMany', { months: `${names} ${String(year)}` });
}
