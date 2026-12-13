import { createContext, useContext } from 'react';
import { FAMILY, useWhose } from '../../features/family/whose';
import type { Transaction } from '../../features/transactions/transactionsApi';
import { RATES_TO_UAH } from '../../features/transactions/transactionsFakeApi';

/**
 * The three directions of the design round, the final prototype (variant 1's form, variant 3's slip) and its other slip
 * with Planned and Income big (`big`, owner 2026-12-13).
 */
export type Variant = 1 | 2 | 3 | 'final' | 'big';

/** Where the form asks: the final prototype asks as variant 1 does. */
export const formVariant = (variant: Variant): 1 | 2 | 3 =>
  variant === 'final' || variant === 'big' ? 1 : variant;

export const VariantContext = createContext<Variant>(1);

export function useVariant() {
  return useContext(VariantContext);
}

/** Whose month's budget an income raises: the person's own, or the family's. */
export type Whose = 'Mine' | 'Family';

/**
 * An income saved in the prototype, as the API would keep it: its amount in the budget's currency (at the NBU rate of
 * its day, I-042) and whose budget it raises, if any. Tied to the transaction: changing or deleting it changes the raise.
 */
export interface SavedIncome {
  id: string;
  date: string;
  /** In the report currency (UAH), what the budget grows by when added. */
  amount: number;
  /** The amount as saved, when the account is in another currency: `$50` beside `≈ 2 277 ₴`. */
  original?: { amount: number; currency: string };
  category: string;
  note: string | null;
  addedTo: Whose | null;
  /** The transaction itself, so a row of the budget's sum opens its form. */
  transaction: Transaction;
}

export interface IncomeStore {
  incomes: SavedIncome[];
  /** Saves (or with `null` deletes) one income; the Budget page counts it again. */
  put: (id: string, income: SavedIncome | null) => void;
  /** Whether the family's month is planned too: then the form offers *Mine / Family*. */
  familyPlanned: boolean;
}

export const IncomeContext = createContext<IncomeStore>({
  incomes: [],
  put: () => undefined,
  familyPlanned: false,
});

export function useIncomes() {
  return useContext(IncomeContext);
}

/** What the month's budget was planned at before any income was added: the person's and the family's. */
export const BASE = { Mine: 50_000, Family: 60_000 } as const;

/** The incomes added to one month's budget, oldest first. */
export function addedIn(incomes: SavedIncome[], month: string, whose: Whose) {
  return incomes
    .filter((income) => income.addedTo === whose && income.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export const sumOf = (items: { amount: number }[]) =>
  items.reduce((sum, item) => sum + item.amount, 0);

/** The income's amount in the budget's currency, at the NBU rate of its day (I-042). */
export function inBudgetCurrency(amount: number, currency: string) {
  return Math.round(amount * (RATES_TO_UAH[currency] ?? 1));
}

/** The incomes added to the month's budget the slip shows: the family's in the family's month (F-036). */
export function useAdded(month: string) {
  const { who } = useWhose();
  const { incomes } = useIncomes();
  const whose: Whose = who === FAMILY ? 'Family' : 'Mine';
  const added = addedIn(incomes, month, whose);
  return { whose, added, planned: BASE[whose], sum: sumOf(added) };
}
