import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../shared/api/client';
import type { components } from '../../shared/api/schema';
import { accountsQuery } from '../accounts/accountsApi';
import { budgetKey } from '../budget/budgetApi';
import { jarsKey } from '../jars/jarsApi';

type Schemas = components['schemas'];

export type TaxKind = Schemas['TaxKind'];
export type TaxPaid = Schemas['TaxPaid'];

/** A tax's due date (F-039, round 4): the `day` of the month `monthsAfter` months after the quarter (or month). */
export interface TaxDue {
  day: number;
  monthsAfter: number;
}

/**
 * One of the person's taxes (F-039): a percentage of taxed income or a fixed sum a month (this month's, for ЄСВ's
 * yearly sum), paid every month or once a quarter. `paidNow`: how it is paid this month, when a change counts from the
 * next one.
 */
export interface Tax {
  id: string;
  name: string;
  kind: TaxKind;
  value: number;
  paid: TaxPaid;
  due: TaxDue | null;
  yearly: boolean;
  paidNow: TaxPaid | null;
}

/** A payment drawn from a quarter of the Taxes jar: what it took from it and the rest its month paid. */
export interface QuarterPayment {
  transactionId: string;
  date: string;
  amount: number;
  fromReserve: number;
  /** Money taken out of the Taxes jar by hand, not a payment. */
  takenOut: boolean;
}

/**
 * A quarter of the Taxes jar (F-039, ADR 0046), in hryvnias: `quarter` is its first day (`2026-10-01`), its months'
 * parts, the payments from it, what's left, its due dates (none for taxes without one), and, once closed, when and
 * what it let go of.
 */
export interface Quarter {
  quarter: string;
  months: { month: string; amount: number }[];
  setAside: number;
  paid: number;
  left: number;
  payments: QuarterPayment[];
  due: { date: string; taxes: string[] }[];
  closedOn: string | null;
  closedByHand: boolean;
  released: number;
}

/** The person's tax settings: their taxes, what is taxed, the tax category, the Taxes jar and its quarters. */
export interface TaxSettings {
  taxes: Tax[];
  taxedAccounts: string[];
  taxedCategories: string[];
  categoryId: string | null;
  reserveJarId: string | null;
  /** The open quarters and the one closed last, the newest first. */
  quarters: Quarter[];
  /** The quarter a payment today draws from (the one before while it is open). */
  quarterToPay: string | null;
}

export const toSettings = (item: Schemas['TaxSettingsItem']): TaxSettings => ({
  taxes: item.taxes.map((tax) => ({
    id: tax.id,
    name: tax.name,
    kind: tax.kind,
    value: Number(tax.value),
    paid: tax.paid,
    due: tax.due ? { day: Number(tax.due.day), monthsAfter: Number(tax.due.monthsAfter) } : null,
    yearly: tax.yearly,
    paidNow: tax.paidNow,
  })),
  taxedAccounts: item.taxedAccounts,
  taxedCategories: item.taxedCategories,
  categoryId: item.categoryId,
  reserveJarId: item.reserveJarId,
  quarters: item.quarters.map((quarter) => ({
    quarter: quarter.quarter,
    months: quarter.months.map((month) => ({ month: month.month, amount: Number(month.amount) })),
    setAside: Number(quarter.setAside),
    paid: Number(quarter.paid),
    left: Number(quarter.left),
    payments: quarter.payments.map((payment) => ({
      transactionId: payment.transactionId,
      date: payment.date,
      amount: Number(payment.amount),
      fromReserve: Number(payment.fromReserve),
      takenOut: payment.takenOut,
    })),
    due: quarter.due.map((due) => ({ date: due.date, taxes: due.taxes })),
    closedOn: quarter.closedOn,
    closedByHand: quarter.closedByHand,
    released: Number(quarter.released),
  })),
  quarterToPay: item.quarterToPay,
});

export const taxesKey = ['taxes'] as const;

export const taxesQuery = queryOptions({
  queryKey: taxesKey,
  queryFn: async ({ signal }): Promise<TaxSettings> => {
    const { data, response } = await apiClient.GET('/api/taxes', { signal });
    if (!response.ok || !data)
      throw new Error(`Couldn’t load the taxes: ${String(response.status)}`);
    return toSettings(data);
  },
});

/** A tax to add or change. */
export interface SaveTax {
  name: string;
  kind: TaxKind;
  value: number;
  paid: TaxPaid;
  due: TaxDue | null;
  yearly: boolean;
}

type Change =
  | { kind: 'preset' }
  | { kind: 'add'; tax: SaveTax }
  | { kind: 'update'; id: string; tax: SaveTax }
  | { kind: 'delete'; id: string }
  | { kind: 'taxed'; accounts: string[]; categories: string[] }
  | { kind: 'category'; categoryId: string }
  | { kind: 'reset' }
  | { kind: 'closeQuarter'; quarter: string }
  | { kind: 'month'; month: string; expected: number | null; byHand: number | null };

/** A refused change, with the answer's status: 404 for a month without a plan, 409 for a quarter not open. */
export class TaxChangeError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`Couldn’t change the taxes: ${String(status)}`);
    this.status = status;
  }
}

async function send(change: Change) {
  switch (change.kind) {
    case 'preset':
      return apiClient.POST('/api/taxes/preset');
    case 'add':
      return apiClient.POST('/api/taxes', { body: change.tax });
    case 'update':
      return apiClient.PUT('/api/taxes/{id}', {
        params: { path: { id: change.id } },
        body: change.tax,
      });
    case 'delete':
      return apiClient.DELETE('/api/taxes/{id}', { params: { path: { id: change.id } } });
    case 'taxed':
      return apiClient.PUT('/api/taxes/taxed', {
        body: { accounts: change.accounts, categories: change.categories },
      });
    case 'category':
      return apiClient.PUT('/api/taxes/category', { body: { categoryId: change.categoryId } });
    case 'reset':
      return apiClient.POST('/api/taxes/reset');
    case 'closeQuarter':
      return apiClient.POST('/api/taxes/quarters/{quarter}/close', {
        params: { path: { quarter: change.quarter } },
      });
    case 'month':
      return apiClient.PUT('/api/taxes/month', {
        body: { month: change.month, expected: change.expected, byHand: change.byHand },
      });
  }
}

/**
 * Changes the tax settings; the answer is the settings as they are now. The month's plan, the jars and the accounts'
 * free money follow them, so they are fetched again.
 */
/** The error each change shows when it fails (DESIGN_RULES §8: what failed, and what to do). */
const ERRORS = {
  preset: 'taxes.errors.preset',
  add: 'taxes.errors.add',
  update: 'taxes.errors.update',
  delete: 'taxes.errors.delete',
  taxed: 'taxes.errors.taxed',
  category: 'taxes.errors.category',
  reset: 'taxes.errors.reset',
  closeQuarter: 'taxes.errors.closeQuarter',
  month: 'taxes.errors.month',
} as const satisfies Record<Change['kind'], string>;

export const taxErrorOf = (kind: Change['kind']) => ERRORS[kind];

export function useChangeTaxes() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (change: Change): Promise<TaxSettings> => {
      const { data, response } = await send(change);
      if (!response.ok || !data) throw new TaxChangeError(response.status);
      return toSettings(data);
    },
    onSuccess: async (settings) => {
      queryClient.setQueryData(taxesKey, settings);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: budgetKey }),
        queryClient.invalidateQueries({ queryKey: jarsKey }),
        queryClient.invalidateQueries({ queryKey: accountsQuery.queryKey }),
      ]);
    },
  });
}
