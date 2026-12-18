import { useQuery } from '@tanstack/react-query';
import { shiftMonth } from '../budget/budget';
import { quarterOf } from './taxes';
import { taxesQuery, type TaxSettings } from './taxesApi';

/** The person's tax settings, while they have taxes; none otherwise (or while loading). */
export function useTaxSettings(): TaxSettings | null {
  const taxes = useQuery(taxesQuery);
  return taxes.data && taxes.data.taxes.length > 0 ? taxes.data : null;
}

/** The quarter a payment on this day draws from: the one before while it's open, else the day's own (ADR 0046). */
export function quarterToPay(settings: TaxSettings, date: string): string {
  const before = quarterOf(`${shiftMonth(date.slice(0, 7), -3)}-01`);
  const open = settings.quarters.find((quarter) => quarter.quarter === before);
  return open && open.closedOn == null ? before : quarterOf(date);
}

/** An expense in the tax category, for someone with a Taxes jar, is a tax payment (F-039). */
export const paysTax = (settings: TaxSettings | null, categoryId: string | null) =>
  settings?.reserveJarId != null && categoryId != null && categoryId === settings.categoryId;
