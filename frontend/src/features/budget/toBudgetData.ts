import { useQuery } from '@tanstack/react-query';
import { useWhose } from '../family/whose';
import { nbuRate } from '../transactions/exchange';
import { moneyIn } from './budget';
import { familyMonthQuery, monthBudgetQuery, type MonthBudgetData } from './budgetApi';

/**
 * The budgets money on `date` can be added to (I-049, I-053): the person's month's and the family's, each only while
 * that month is planned (Q 4). An income added to the budget, or money taken out of a jar to spend, raises every one of
 * them (the owner's review of PR #148, 2026-12-14); `data` is either, for what needs only to know one is planned.
 */
export function useBudgetsToAdd(date: string) {
  const month = date.slice(0, 7);
  const { lens } = useWhose();
  const own = useQuery(monthBudgetQuery(month));
  const family = useQuery({ ...familyMonthQuery(month), enabled: lens });
  const mine = own.data?.planned && own.data.total != null ? own.data : undefined;
  const theirs =
    lens && family.data?.inFamily && family.data.month.planned && family.data.month.total != null
      ? family.data.month
      : undefined;
  return { month, mine, theirs, data: mine ?? theirs };
}

/** What money added to one month's budget does to it: the budget now, what it adds, in the budget's own currency. */
export interface Raise {
  was: number;
  adds: number;
  currency: string;
  money: (amount: number) => string;
}

/**
 * `amount` in `currency` added to `data`'s budget (I-049, I-053), at the NBU rate in `rates` when the budget is kept in
 * another currency (nothing added while there is none). `editingId`: an income changed, its earlier raise not counted
 * twice.
 */
export function raiseOf(
  data: MonthBudgetData,
  amount: number,
  currency: string,
  rates: Record<string, number> | undefined,
  editingId?: string,
): Raise {
  const budgetCurrency = data.totalCurrency ?? data.currency;
  const own = data.added.find((income) => income.id === editingId)?.amount ?? 0;
  const rate =
    currency === budgetCurrency ? 1 : rates ? nbuRate(currency, budgetCurrency, rates) : null;
  return {
    was: (data.total ?? 0) - own,
    adds: rate == null ? 0 : Math.round(Math.max(0, amount) * rate),
    currency: budgetCurrency,
    money: moneyIn(budgetCurrency),
  };
}
