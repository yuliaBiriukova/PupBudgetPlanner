import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../shared/api/client';
import type { components } from '../../shared/api/schema';

type Schemas = components['schemas'];

/**
 * A category on the Budget page: its budget this month (none without one) and what was spent on it; in `currency` when
 * its budget is kept in another one than the month's (I-041: rent in dollars), otherwise (none) in the month's.
 */
export interface BudgetCategory {
  id: string;
  name: string;
  budget: number | null;
  spent: number;
  currency: string | null;
}

/**
 * An expense group: its own budget (none when it counts with its categories' sum) and the spending counted against it:
 * all its categories', but only the planned ones' in a group without its own budget, whose others' is `unbudgeted`
 * (I-037; 0 otherwise).
 */
export interface BudgetGroup {
  id: string;
  name: string;
  /** In `currency` when its own budget is kept in another one than the month's (I-042), with `spent`. */
  budget: number | null;
  spent: number;
  unbudgeted: number;
  categories: BudgetCategory[];
  currency: string | null;
}

/**
 * A jar in the month's plan (F-034): what the month plans for it and what of it is set aside, both in the jar's
 * `currency` (I-039: a dollar jar is planned in dollars; `MonthBudgetData.jarRates` converts it).
 */
export interface BudgetJar {
  id: string;
  name: string;
  icon: Schemas['JarIcon'];
  color: Schemas['JarColor'];
  currency: string;
  planned: number;
  setAside: number;
  /** The order the jars were planned in (I-056): the saved money fills them in it; the lines are in the person’s own. */
  planOrder: number;
  isClosed: boolean;
}

/**
 * The month's saved money two ways (F-034): what's left of its budget, and income minus expenses, both less `toTaxes`,
 * the taxes it set aside (B-054); and what went into jars from it already.
 */
export interface SavedMoneyData {
  leftOfBudgets: number;
  net: number;
  intoJars: number;
  toTaxes: number;
}

/**
 * An income added to the month's budget (I-049: a gift, a bonus), tied to it: its amount in the currency the budget's
 * total is in (`totalCurrency`, else the month's), at the NBU rate of its day. In the family's month someone else's
 * income kept from the family (a Hidden account, a private category) comes without its category and note. Money taken
 * out of a jar to spend (I-053) comes the same way, `fromJar`, with the jar's name in `jar` (none for another member's
 * own jar, which the family doesn't see) and no category.
 */
export interface AddedIncome {
  id: string;
  personId: string;
  date: string;
  category: string | null;
  note: string | null;
  amount: number;
  jar?: string | null;
  fromJar?: boolean;
  /** I-060: the currency it came in (its account's, or the jar's), and what it is in it, as it came. */
  currency: string;
  original: number;
  /** I-060: what it is in the month's currency at the NBU rate of its day, whole. */
  inMonth: number;
}

/**
 * An expense left out of the month's budget (I-053: "Don't count in the budget"): its amount in the month's currency at
 * the NBU rate of its day. It isn't in `spent` or any line, only in the saved money's income − expenses.
 */
export interface NotCountedExpense {
  id: string;
  personId: string;
  date: string;
  category: string | null;
  note: string | null;
  amount: number;
}

/**
 * One month of the person's budget (F-033) as the API sends it, amounts as numbers. `planned` is false for a month
 * never planned, whose `startFrom` names the last planned month before it (`2026-10`). `spent` is all the month's
 * expenses, in the report currency `currency`. The total is in `totalCurrency` when it is kept in another one (I-042:
 * a salary in dollars), and `totalSpent` is then all the month's expenses in it, each at the NBU rate of its day.
 */
export interface MonthBudgetData {
  month: string;
  currency: string;
  planned: boolean;
  startFrom: string | null;
  /**
   * The budget of the month Start from … copies (I-044), in `startFromCurrency` when that is kept in another
   * currency; none for a planned month.
   */
  startFromTotal: number | null;
  startFromCurrency: string | null;
  total: number | null;
  totalCurrency: string | null;
  totalSpent: number | null;
  spent: number;
  groups: BudgetGroup[];
  ratesMissing: boolean;
  /** The month's income, in the report currency (F-034). */
  income: number;
  /** The month's plan for jars, in the plan's order (F-034). */
  jars: BudgetJar[];
  saved: SavedMoneyData;
  /**
   * Units of the month's currency for one unit of each other currency the person's jars are in, at today's NBU rate
   * (I-039): `{ USD: 41.35 }`. A currency without a rate isn't listed.
   */
  jarRates: Record<string, number>;
  /** The same for the currencies its categories' (I-041), groups' and total's (I-042) budgets are kept in. */
  lineRates: Record<string, number>;
  /**
   * The incomes added to the month's budget (I-049), the oldest first: `total` has them in it, so what was planned is
   * `total` less their sum (`plannedTotalOf`).
   */
  added: AddedIncome[];
  /**
   * The month's budget as planned, without what was added to it, in the currency it is kept in: `plannedCurrency`,
   * else `totalCurrency`, else the month's.
   */
  plannedTotal: number | null;
  /**
   * I-060: a budget kept in another currency than the month's with something added to it in a third one (a hryvnia
   * gift in a dollar budget) is summed in the month's currency, each part on its own; this is then the currency the
   * planned part is kept in, and `totalCurrency` is none. None otherwise.
   */
  plannedCurrency: string | null;
  /** The month's expenses left out of its budget (I-053), the oldest first. */
  notCounted: NotCountedExpense[];
  /** The month's taxes (F-039), in hryvnias; none without taxes. */
  tax: MonthTaxData | null;
}

/** One tax's part of the month's taxes (F-039). */
export interface MonthTaxPart {
  name: string;
  kind: Schemas['TaxKind'];
  value: number;
  paid: Schemas['TaxPaid'];
  amount: number;
}

/**
 * The month's taxes (F-039, ADR 0046), in hryvnias: worked out from the taxed income (or the expected one while there
 * is none), or typed by hand; `intoReserve` goes into the Taxes jar, `thisMonth` is paid in the month, as the tax
 * category's budget. `categoryId`: the tax category, whose row the Budget page draws as the Taxes row. `members`: each
 * one's part and how it's made, on the family's month.
 */
export interface MonthTaxData {
  categoryId: string | null;
  parts: MonthTaxPart[];
  rate: number;
  taxedIncome: number;
  expected: number | null;
  onExpected: boolean;
  worked: number;
  byHand: number | null;
  total: number;
  intoReserve: number;
  thisMonth: number;
  members: MemberTax[] | null;
}

/**
 * A family member's part of the month's taxes (B-035): their percentages count `income`, the taxed one or the expected
 * one (`onExpected`); `byHand`: they typed the total, so it isn't the parts' sum.
 */
export interface MemberTax {
  personId: string;
  total: number;
  income: number;
  onExpected: boolean;
  byHand: boolean;
  parts: MonthTaxPart[];
}

const rates = (data: Record<string, number | string>) =>
  Object.fromEntries(Object.entries(data).map(([currency, rate]) => [currency, Number(rate)]));

const amount = (value: number | string) => Number(value);
const optional = (value: number | string | null) => (value === null ? null : Number(value));

const toTaxPart = (part: Schemas['MonthTaxPartLine']): MonthTaxPart => ({
  name: part.name,
  kind: part.kind,
  value: amount(part.value),
  paid: part.paid,
  amount: amount(part.amount),
});

export const toMonthBudget = (data: Schemas['MonthBudget']): MonthBudgetData => ({
  month: data.month,
  currency: data.currency,
  planned: data.planned,
  startFrom: data.startFrom,
  startFromTotal: optional(data.startFromTotal ?? null),
  startFromCurrency: data.startFromCurrency ?? null,
  total: optional(data.total),
  totalCurrency: data.totalCurrency ?? null,
  totalSpent: optional(data.totalSpent ?? null),
  spent: amount(data.spent),
  groups: data.groups.map((group) => ({
    id: group.id,
    name: group.name,
    budget: optional(group.budget),
    spent: amount(group.spent),
    unbudgeted: amount(group.unbudgeted),
    currency: group.currency ?? null,
    categories: group.categories.map((category) => ({
      id: category.id,
      name: category.name,
      budget: optional(category.budget),
      spent: amount(category.spent),
      currency: category.currency ?? null,
    })),
  })),
  ratesMissing: data.ratesMissing,
  income: amount(data.income),
  jars: data.jars.map((jar) => ({
    id: jar.id,
    name: jar.name,
    icon: jar.icon,
    color: jar.color,
    currency: jar.currency,
    planned: amount(jar.planned),
    setAside: amount(jar.setAside),
    planOrder: Number(jar.planOrder),
    isClosed: jar.isClosed,
  })),
  saved: {
    leftOfBudgets: amount(data.saved.leftOfBudgets),
    net: amount(data.saved.net),
    intoJars: amount(data.saved.intoJars),
    toTaxes: amount(data.saved.toTaxes),
  },
  jarRates: rates(data.jarRates),
  lineRates: rates(data.lineRates),
  added: data.added.map((income) => ({
    id: income.id,
    personId: income.personId,
    date: income.date,
    category: income.category,
    note: income.note,
    amount: amount(income.amount),
    jar: income.jar ?? null,
    fromJar: income.fromJar,
    currency: income.currency ?? '',
    original: amount(income.original ?? 0),
    inMonth: amount(income.inMonth ?? 0),
  })),
  plannedTotal: optional(data.plannedTotal ?? null),
  plannedCurrency: data.plannedCurrency ?? null,
  tax: data.tax
    ? {
        categoryId: data.tax.categoryId,
        parts: data.tax.parts.map(toTaxPart),
        rate: amount(data.tax.rate),
        taxedIncome: amount(data.tax.taxedIncome),
        expected: optional(data.tax.expected),
        onExpected: data.tax.onExpected,
        worked: amount(data.tax.worked),
        byHand: optional(data.tax.byHand),
        total: amount(data.tax.total),
        intoReserve: amount(data.tax.intoReserve),
        thisMonth: amount(data.tax.thisMonth),
        members:
          data.tax.members?.map((member) => ({
            personId: member.personId,
            total: amount(member.total),
            income: amount(member.income),
            onExpected: member.onExpected,
            byHand: member.byHand,
            parts: member.parts.map(toTaxPart),
          })) ?? null,
      }
    : null,
  notCounted: (data.notCounted ?? []).map((expense) => ({
    id: expense.id,
    personId: expense.personId,
    date: expense.date,
    category: expense.category,
    note: expense.note,
    amount: amount(expense.amount),
  })),
});

/** The incomes added to the month's budget, summed, in its total's currency (I-049). */
export const addedSumOf = (data: Pick<MonthBudgetData, 'added'>) =>
  data.added.reduce((sum, income) => sum + income.amount, 0);

/**
 * The month's budget as planned, without the incomes added to it (I-049), in the currency it is kept in (I-060:
 * `plannedCurrency` when the total is summed in another one); none without a budget.
 */
export const plannedTotalOf = (
  data: Pick<MonthBudgetData, 'total' | 'added'> & Partial<Pick<MonthBudgetData, 'plannedTotal'>>,
) => (data.total == null ? null : (data.plannedTotal ?? data.total - addedSumOf(data)));

/** Every month's budget: fetched again after a budget or a transaction changes, or the report currency. */
export const budgetKey = ['budget'] as const;

/** Whose plan a change is for (F-036): the person's own, or the family's, which anyone in it plans. */
export type PlanScope = 'me' | 'family';

/** Someone whose spending the family's month shows: everyone in it, you first; then anyone who left and spent in it. */
export interface FamilyBudgetPerson {
  id: string;
  name: string;
  isYou: boolean;
  hasLeft: boolean;
}

/**
 * The family's month (F-036): `month` reads as a person's (its groups and categories your copies of the Family ones, in
 * the family's currency), `splits` who spent what on each group and category by id and `totalSplit` on the whole month,
 * in the order of `people`; `privateMoneyOf` the people some of whose money isn't counted (a Hidden account or a private
 * category). `inFamily` is false for someone not in a family.
 */
export interface FamilyMonthData {
  inFamily: boolean;
  month: MonthBudgetData;
  people: FamilyBudgetPerson[];
  splits: Record<string, number[]>;
  totalSplit: number[];
  privateMoneyOf: string[];
}

export const toFamilyMonth = (data: Schemas['FamilyMonthBudget']): FamilyMonthData => ({
  inFamily: data.inFamily,
  month: toMonthBudget(data.month),
  people: data.people.map((person) => ({
    id: person.id,
    name: person.name,
    isYou: person.isYou,
    hasLeft: person.hasLeft,
  })),
  splits: Object.fromEntries(data.splits.map((split) => [split.id, split.spent.map(amount)])),
  totalSplit: data.totalSplit.map(amount),
  privateMoneyOf: data.privateMoneyOf,
});

/** The family's month (`2026-12`), under the budget's key: a change to either plan or a transaction fetches it again. */
export const familyMonthQuery = (month: string) =>
  queryOptions({
    queryKey: [...budgetKey, 'family', month],
    queryFn: async ({ signal }): Promise<FamilyMonthData> => {
      const { data, response } = await apiClient.GET('/api/budget/family', {
        params: { query: { month } },
        signal,
      });
      if (!response.ok || !data)
        throw new Error(`Couldn't load the family's budget: ${String(response.status)}`);
      return toFamilyMonth(data);
    },
  });

/** One month (`2026-11`). */
export const monthBudgetQuery = (month: string) =>
  queryOptions({
    queryKey: [...budgetKey, month],
    queryFn: async ({ signal }): Promise<MonthBudgetData> => {
      const { data, response } = await apiClient.GET('/api/budget', {
        params: { query: { month } },
        signal,
      });
      if (!response.ok || !data)
        throw new Error(`Couldn't load the budget: ${String(response.status)}`);
      return toMonthBudget(data);
    },
  });

/** Which budget a change is for: the month's total, an expense group's own, a category's or a jar's (F-034). */
export type BudgetTarget =
  | { kind: 'total' }
  | { kind: 'group'; id: string }
  | { kind: 'category'; id: string }
  | { kind: 'jar'; id: string };

/**
 * What the API said when a budget doesn't fit (it checks the same rule as the page): its words. The page shows its
 * own, worked out before saving; this is for when the plan changed elsewhere meanwhile.
 */
export class BudgetRefused extends Error {}

/** The API's 409 for a currency without an NBU rate today (I-039, I-041); the page shows its own words. */
const noRateText = 'no-rate';

/** The refusal for a currency without a rate today. */
export const isNoRate = (error: Error | null) =>
  error instanceof BudgetRefused && error.message === noRateText;

async function refusalOf(response: Response, fallback: string): Promise<Error> {
  if (response.status === 409) return new BudgetRefused(noRateText);
  if (response.status === 400) {
    const problem = (await response.json().catch(() => null)) as {
      errors?: Record<string, string[]>;
    } | null;
    const text = problem?.errors?.amount?.[0];
    if (text) return new BudgetRefused(text);
  }
  return new Error(`${fallback}: ${String(response.status)}`);
}

/**
 * The family's plan (F-036): its total, a Family group's or a Family category's budget, by your copy's id; a family
 * jar's line (F-037).
 */
async function setFamilyBudget(
  target: BudgetTarget,
  body: { month: string; amount: number | null; currency?: string | null },
) {
  const { response } =
    target.kind === 'total'
      ? await apiClient.PUT('/api/budget/family/total', { body })
      : target.kind === 'group'
        ? await apiClient.PUT('/api/budget/family/groups/{id}', {
            params: { path: { id: target.id } },
            body,
          })
        : target.kind === 'category'
          ? await apiClient.PUT('/api/budget/family/categories/{id}', {
              params: { path: { id: target.id } },
              body,
            })
          : await apiClient.PUT('/api/budget/family/jars/{id}', {
              params: { path: { id: target.id } },
              body,
            });
  return response;
}

/**
 * Sets or (no amount) removes one budget of `month`, in your own plan or the family's (`scope`, F-036); the month is
 * planned (empty) first if it wasn't. The total's, a group's (I-042) and a category's (I-041) budget may be in another
 * `currency` than the month's.
 */
export function useSetBudget(month: string, scope: PlanScope = 'me') {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      target,
      amount,
      currency,
    }: {
      target: BudgetTarget;
      amount: number | null;
      currency?: string;
    }) => {
      const body = currency ? { month, amount, currency } : { month, amount };
      if (scope === 'family') {
        const response = await setFamilyBudget(target, body);
        if (!response.ok) throw await refusalOf(response, "Couldn't save the budget");
        return;
      }
      const { response } =
        target.kind === 'total'
          ? await apiClient.PUT('/api/budget/total', { body })
          : target.kind === 'group'
            ? await apiClient.PUT('/api/budget/groups/{id}', {
                params: { path: { id: target.id } },
                body,
              })
            : target.kind === 'category'
              ? await apiClient.PUT('/api/budget/categories/{id}', {
                  params: { path: { id: target.id } },
                  body,
                })
              : await apiClient.PUT('/api/budget/jars/{id}', {
                  params: { path: { id: target.id } },
                  body,
                });
      if (!response.ok) throw await refusalOf(response, "Couldn't save the budget");
    },
    onSettled: async (_data, _error, { target }) => {
      await queryClient.invalidateQueries({ queryKey: budgetKey });
      // A jar's window says this month's plan for it (F-034; jarsApi's key)
      if (target.kind === 'jar') await queryClient.invalidateQueries({ queryKey: ['jars'] });
    },
  });
}

/**
 * Plans a month not planned yet: as a copy of the last planned one (`copyLast`), or empty; your own or the family's
 * (`scope`, F-036: whoever plans it first plans it for everyone).
 */
export function useStartMonth(scope: PlanScope = 'me') {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      month,
      copyLast,
      total,
      currency,
    }: {
      month: string;
      copyLast: boolean;
      /** Starting empty: the month's budget, what you expect to earn (I-044), in `currency` (none: the month's). */
      total?: number;
      currency?: string;
    }) => {
      const { response } = await apiClient.POST(
        scope === 'family' ? '/api/budget/family/start' : '/api/budget/start',
        { body: copyLast ? { month, copyLast } : { month, copyLast, total, currency } },
      );
      // Planned already (another device or tab): what's there is what the page shows next
      if (!response.ok && response.status !== 409)
        throw new Error(`Couldn't plan the month: ${String(response.status)}`);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: budgetKey }),
  });
}

/**
 * Deletes `month`'s plan (owner's review of PR #115): its total and every group and category budget; the month is then
 * not planned. Your own or the family's (`scope`, I-045: anyone in the family deletes it for everyone). Gone already
 * (another device, tab or person) is what was asked for.
 */
export function useDeletePlan(scope: PlanScope = 'me') {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (month: string) => {
      const { response } = await apiClient.DELETE(
        scope === 'family' ? '/api/budget/family' : '/api/budget',
        { params: { query: { month } } },
      );
      if (!response.ok && response.status !== 404)
        throw new Error(`Couldn't delete the plan: ${String(response.status)}`);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: budgetKey }),
  });
}
