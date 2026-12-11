import type { components } from '../../shared/api/schema';
import { familyOf, familyViewsRoutes } from '../../features/family/familyViewsFakeApi';
import { notPlannedMonth, plannedMonth } from '../../features/budget/budgetTestData';
import { shiftMonth, thisMonth } from '../../features/budget/budget';
import type { MockRoutes } from '../../test/mockRoutes';

type MonthBudget = components['schemas']['MonthBudget'];

/** Last month's budget (what was expected to come in), which Start from … copies. */
export const LAST_TOTAL = 50_000;

/** What the prototype has done to this month: started (from last month or empty), its budget and lines. */
interface Store {
  started: 'copied' | 'empty' | null;
  total: number | null;
  totalCurrency: string | null;
  groups: Record<string, number | null>;
  categories: Record<string, number | null>;
}

const amountOf = (body: unknown): { amount: number | null; currency?: string } =>
  body as { amount: number | null; currency?: string };

/**
 * The app's fake API as Olena (no family): this month isn't planned yet; last month and the ones before are, with
 * 52 000 ₴ in against 50 000 expected (the "more than planned" line). Starting this month and changing its lines
 * stay while the story is open. This month's income so far is `income`.
 */
export function monthBudgetRoutes(income: number): MockRoutes {
  const store: Store = {
    started: null,
    total: null,
    totalCurrency: null,
    groups: {},
    categories: {},
  };
  const month = thisMonth();
  const withStore = (data: MonthBudget): MonthBudget => {
    const total = store.total ?? data.total;
    const dollars = store.totalCurrency != null && store.totalCurrency !== 'UAH';
    const spent = Number(data.spent);
    return {
      ...data,
      planned: true,
      startFrom: null,
      total,
      totalCurrency: dollars ? store.totalCurrency : undefined,
      totalSpent: dollars ? Math.round(spent / 41.35) : undefined,
      lineRates: { USD: 41.35 },
      income,
      saved: { ...data.saved, net: income - spent },
      groups: data.groups.map((group) => ({
        ...group,
        budget: group.id in store.groups ? (store.groups[group.id] ?? null) : group.budget,
        categories: group.categories.map((category) => ({
          ...category,
          budget:
            category.id in store.categories
              ? (store.categories[category.id] ?? null)
              : category.budget,
        })),
      })),
    };
  };
  return {
    ...familyViewsRoutes(familyOf('No family')),
    '/api/jars': { json: [] },
    '/api/rates': {
      json: { date: month, status: 'Current', rates: [{ currency: 'USD', rate: 41.35 }] },
    },
    '/api/push/key': { json: { publicKey: null } },
    '/api/budget': (_, query) => {
      const asked = query.get('month') ?? month;
      if (asked < month) return { json: plannedMonth(asked) };
      if (asked > month || !store.started)
        return { json: notPlannedMonth(asked, asked > month ? null : shiftMonth(month, -1)) };
      return {
        json: withStore(
          store.started === 'copied' ? plannedMonth(month) : notPlannedMonth(month, null),
        ),
      };
    },
    'POST /api/budget/start': (body) => {
      const { copyLast } = body as { copyLast: boolean };
      store.started = copyLast ? 'copied' : 'empty';
      if (copyLast && store.total == null) store.total = LAST_TOTAL;
      return { status: 204 };
    },
    'PUT /api/budget/total': (body) => {
      const { amount, currency } = amountOf(body);
      store.total = amount;
      store.totalCurrency = currency ?? null;
      return { status: 204 };
    },
    'PUT /api/budget/groups/{id}': (body, _, { id = '' }) => {
      store.groups[id] = amountOf(body).amount;
      return { status: 204 };
    },
    'PUT /api/budget/categories/{id}': (body, _, { id = '' }) => {
      store.categories[id] = amountOf(body).amount;
      return { status: 204 };
    },
    'DELETE /api/budget': () => {
      store.started = null;
      store.total = null;
      store.groups = {};
      store.categories = {};
      return { status: 204 };
    },
  };
}
