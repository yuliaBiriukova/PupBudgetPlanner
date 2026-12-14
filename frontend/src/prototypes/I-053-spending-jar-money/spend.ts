import { createContext, useContext } from 'react';
import { DEFAULT_CATEGORIES } from '../../features/categories/categoriesTestData';
import type { Transaction } from '../../features/transactions/transactionsApi';

/** I-053 prototype: which direction the story shows; the final prototype is variant 1 without the boxes' notes. */
export type Variant = 1 | 2 | 3 | 'final';

export const VariantContext = createContext<Variant>(1);

/** The direction whose parts the story shows: the final prototype is built from variant 1's. */
export const useVariant = () => {
  const variant = useContext(VariantContext);
  return variant === 'final' ? 1 : variant;
};

/** The final prototype: the two boxes add no text when ticked. */
export const useFinal = () => useContext(VariantContext) === 'final';

/** Money taken out of a jar in the prototype; `toBudget`: added to its month's budget. */
export interface TakenOut {
  id: string;
  jarId: string;
  jarName: string;
  accountId: string;
  accountName: string;
  date: string;
  amount: number;
  toBudget: boolean;
}

/** An expense saved in the prototype; `notCounted`: *Don't count in the budget*. */
export interface SavedExpense {
  transaction: Transaction;
  notCounted: boolean;
}

export interface SpendStore {
  takeOuts: TakenOut[];
  expenses: SavedExpense[];
  takeOut: (item: Omit<TakenOut, 'id'>) => void;
  /** Saved (or changed) with its box; `null` when deleted. */
  putExpense: (id: string, expense: SavedExpense | null) => void;
}

export const SpendContext = createContext<SpendStore>({
  takeOuts: [],
  expenses: [],
  takeOut: () => undefined,
  putExpense: () => undefined,
});

export const useSpend = () => useContext(SpendContext);

/** The take-outs added to a month's budget. */
export const addedIn = (takeOuts: TakenOut[], month: string) =>
  takeOuts.filter((item) => item.toBudget && item.date.startsWith(month));

/** The expenses of a month left out of its budget. */
export const notCountedIn = (expenses: SavedExpense[], month: string) =>
  expenses.filter((item) => item.notCounted && item.transaction.date.startsWith(month));

export const sumOf = (items: { amount: number }[]) =>
  items.reduce((sum, item) => sum + item.amount, 0);

export const expenseName = (transaction: Transaction) =>
  transaction.note ?? transaction.categoryName ?? '';

/** A category's group, by the ids the form uses. */
export const GROUP_OF = new Map(
  DEFAULT_CATEGORIES.groups.flatMap((group) =>
    group.categories.map((category) => [category.id, group.name] as const),
  ),
);

export const NAME_OF = new Map(
  DEFAULT_CATEGORIES.groups.flatMap((group) =>
    group.categories.map((category) => [category.id, category.name] as const),
  ),
);
