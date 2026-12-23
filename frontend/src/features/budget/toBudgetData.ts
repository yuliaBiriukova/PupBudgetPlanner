import { useQuery } from '@tanstack/react-query';
import { useWhose } from '../family/whose';
import { nbuRate } from '../transactions/exchange';
import { moneyIn } from './budget';
import {
  familyMonthQuery,
  monthBudgetQuery,
  plannedTotalOf,
  type MonthBudgetData,
} from './budgetApi';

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
 * `amount` in `currency` added to `data`'s budget (I-049, I-053), at the NBU rate in `rates` when the budget is summed in
 * another currency (nothing added while there is none). `editingId`: an income changed, its earlier raise not counted
 * twice. I-060: a budget kept in another currency than the month's is summed in the month's once anything added to it
 * is in a third one (this money or one added before), each part on its own: the planned part at today's NBU rate, each
 * part added at the rate of its day.
 */
export function raiseOf(
  data: MonthBudgetData,
  amount: number,
  currency: string,
  rates: Record<string, number> | undefined,
  editingId?: string,
): Raise {
  const kept = data.plannedCurrency ?? data.totalCurrency;
  const others = data.added.filter((income) => income.id !== editingId);
  const mixed =
    kept != null &&
    kept !== data.currency &&
    [currency, ...others.map((income) => income.currency)].some((code) => code && code !== kept);
  const sumIn = mixed ? data.currency : (kept ?? data.currency);
  // What was planned, in the currency the budget is summed in
  const planned = plannedTotalOf(data) ?? 0;
  const plannedIn =
    kept == null || sumIn === kept ? planned : Math.round(planned * (data.lineRates[kept] ?? 0));
  // Each part added before, in that currency: as the API summed it while that is the same one; once this money makes
  // the sum change currency, in the month's at its day's rate, or back in the kept one as it came
  const summedIn = data.totalCurrency ?? data.currency;
  const partIn = (income: MonthBudgetData['added'][number]) =>
    sumIn === summedIn ? income.amount : sumIn === data.currency ? income.inMonth : income.original;
  const rate = currency === sumIn ? 1 : rates ? nbuRate(currency, sumIn, rates) : null;
  return {
    was: plannedIn + others.reduce((sum, income) => sum + partIn(income), 0),
    adds: rate == null ? 0 : Math.round(Math.max(0, amount) * rate),
    currency: sumIn,
    money: moneyIn(sumIn),
  };
}
