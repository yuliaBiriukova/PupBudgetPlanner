import type { components } from '../../shared/api/schema';
import type { BudgetCategory, BudgetGroup } from '../../features/budget/budgetApi';
import { DEFAULT_CATEGORIES } from '../../features/categories/categoriesTestData';
import type { CategoriesOverview } from '../../features/categories/categoriesApi';
import { familyOf, familyViewsRoutes } from '../../features/family/familyViewsFakeApi';
import type { MockRoutes } from '../../test/mockRoutes';

type MonthBudget = components['schemas']['MonthBudget'];

/**
 * F-036's prototype data: Olena (signed in) and Andriy. The ids are the default categories' (`group-3-1` is
 * Groceries), so the quick-add form's picker and the budgets meet. The family's categories are the shared ones of F-035;
 * Clothing, Salon/Barber and the subscriptions are Olena's own.
 */
export const FAMILY_CATEGORY_IDS = new Set([
  'group-2-1', // Rent
  'group-2-2', // Bills
  'group-2-3', // Home supplies
  'group-3-1', // Groceries
  'group-3-3', // Eating out
  'group-3-4', // Transportation
  'group-6-1', // Activities
]);

/** Who spent what in each family line: you (Olena) and Andriy. */
export interface Split {
  you: number;
  andriy: number;
}

interface Row {
  id: string;
  budget: number | null;
  you: number;
  andriy: number;
}

const nameOf = (id: string) =>
  DEFAULT_CATEGORIES.groups.flatMap((g) => g.categories).find((c) => c.id === id)?.name ?? id;
const groupNameOf = (id: string) => DEFAULT_CATEGORIES.groups.find((g) => g.id === id)?.name ?? id;

/** The family's plan: 60 000 in total; Groceries also in Olena's own (3 000 of it hers). */
const FAMILY_PLAN: { id: string; budget: number | null; rows: Row[] }[] = [
  {
    id: 'group-2',
    budget: 30_000,
    rows: [
      { id: 'group-2-1', budget: 18_000, you: 0, andriy: 18_000 },
      { id: 'group-2-2', budget: 5_000, you: 1_840, andriy: 1_800 },
      { id: 'group-2-3', budget: 2_000, you: 1_110, andriy: 1_200 },
    ],
  },
  {
    id: 'group-3',
    budget: 22_000,
    rows: [
      { id: 'group-3-1', budget: 14_000, you: 2_140, andriy: 7_720 },
      { id: 'group-3-3', budget: 3_000, you: 1_260, andriy: 1_200 },
      { id: 'group-3-4', budget: 2_000, you: 0, andriy: 760 },
    ],
  },
  {
    id: 'group-6',
    budget: null,
    rows: [{ id: 'group-6-1', budget: 1_500, you: 640, andriy: 0 }],
  },
];

/** Olena's own plan: 30 000; her own categories and her own limit on Groceries. */
const OWN_PLAN: {
  id: string;
  budget: number | null;
  rows: { id: string; budget: number | null; spent: number }[];
}[] = [
  {
    id: 'group-3',
    budget: 12_000,
    rows: [
      { id: 'group-3-1', budget: 3_000, spent: 2_140 },
      { id: 'group-3-2', budget: 4_000, spent: 1_890 },
      { id: 'group-3-5', budget: 1_200, spent: 900 },
      { id: 'group-3-3', budget: null, spent: 1_260 },
    ],
  },
  {
    id: 'group-7',
    budget: null,
    rows: [
      { id: 'group-7-1', budget: 200, spent: 200 },
      { id: 'group-7-2', budget: 300, spent: 300 },
    ],
  },
  {
    id: 'group-2',
    budget: null,
    rows: [
      { id: 'group-2-2', budget: null, spent: 1_840 },
      { id: 'group-2-3', budget: null, spent: 1_110 },
    ],
  },
  { id: 'group-6', budget: null, rows: [{ id: 'group-6-1', budget: null, spent: 640 }] },
  { id: 'group-4', budget: null, rows: [{ id: 'group-4-1', budget: null, spent: 0 }] },
];

/** The family's spending split by person, by category and group id. */
export function splitsOf(): Record<string, Split> {
  const splits: Record<string, Split> = {};
  for (const group of FAMILY_PLAN) {
    const sum = { you: 0, andriy: 0 };
    for (const row of group.rows) {
      splits[row.id] = { you: row.you, andriy: row.andriy };
      if (group.budget != null || row.budget != null) {
        sum.you += row.you;
        sum.andriy += row.andriy;
      }
    }
    splits[group.id] = sum;
  }
  return splits;
}

function month(
  asked: string,
  total: number,
  groups: BudgetGroup[],
  edits: Record<string, number | null>,
): MonthBudget {
  const applied = groups.map((g) => ({
    ...g,
    budget: g.id in edits ? (edits[g.id] ?? null) : g.budget,
    categories: g.categories.map((c): BudgetCategory => ({
      ...c,
      budget: c.id in edits ? (edits[c.id] ?? null) : c.budget,
    })),
  }));
  const spent = applied.reduce((sum, g) => sum + g.categories.reduce((s, c) => s + c.spent, 0), 0);
  return {
    month: asked,
    currency: 'UAH',
    planned: true,
    startFrom: null,
    total: 'total' in edits ? (edits.total ?? null) : total,
    spent,
    ratesMissing: false,
    income: 64_000,
    jars: [],
    saved: { leftOfBudgets: 0, net: 64_000 - spent, intoJars: 0 },
    jarRates: {},
    groups: applied.map((g) => {
      // I-037: a group without its own budget counts only its planned categories
      const planned = g.categories.filter((c) => c.budget != null);
      const counted = g.budget != null ? g.categories : planned;
      const inGroup = counted.reduce((s, c) => s + c.spent, 0);
      const all = g.categories.reduce((s, c) => s + c.spent, 0);
      return { ...g, spent: inGroup, unbudgeted: g.budget != null ? 0 : all - inGroup };
    }),
  };
}

/** The budgets changed in the prototype's dialogs, kept while the story is open: one set per plan. */
export interface Edits {
  family: Record<string, number | null>;
  me: Record<string, number | null>;
  /** Which plan the open dialog changes: the page says so before it opens one. */
  editing: 'family' | 'me';
  /** Says which plan the next dialog changes. */
  edit: (plan: 'family' | 'me') => void;
}

export function newEdits(): Edits {
  const edits: Edits = {
    family: {},
    me: {},
    editing: 'me',
    edit: (plan) => {
      edits.editing = plan;
    },
  };
  return edits;
}

export function familyMonth(asked: string, edits: Edits): MonthBudget {
  return month(
    asked,
    60_000,
    FAMILY_PLAN.map((g) => ({
      id: g.id,
      name: groupNameOf(g.id),
      budget: g.budget,
      spent: 0,
      unbudgeted: 0,
      categories: g.rows.map((r) => ({
        id: r.id,
        name: nameOf(r.id),
        budget: r.budget,
        spent: r.you + r.andriy,
      })),
    })),
    edits.family,
  );
}

export function ownMonth(asked: string, edits: Edits): MonthBudget {
  return month(
    asked,
    30_000,
    OWN_PLAN.map((g) => ({
      id: g.id,
      name: groupNameOf(g.id),
      budget: g.budget,
      spent: 0,
      unbudgeted: 0,
      categories: g.rows.map((r) => ({
        id: r.id,
        name: nameOf(r.id),
        budget: r.budget,
        spent: r.spent,
      })),
    })),
    edits.me,
  );
}

/** The default categories with F-035's marks: the family's ones and Olena's own. */
export const FAMILY_CATEGORIES: CategoriesOverview = {
  ...DEFAULT_CATEGORIES,
  inFamily: true,
  groups: DEFAULT_CATEGORIES.groups.map((g) => ({
    ...g,
    isFamily: g.categories.some((c) => FAMILY_CATEGORY_IDS.has(c.id)),
    categories: g.categories.map((c) => ({ ...c, isFamily: FAMILY_CATEGORY_IDS.has(c.id) })),
  })),
};

/** F-024's fake API for Olena and Andriy, with both plans: `/api/budget` hers, `/api/budget/family` the family's. */
export function familyBudgetRoutes(edits: Edits): MockRoutes {
  const put = (id: string) => (body: unknown) => {
    const amount = (body as { amount: number | null }).amount;
    edits[edits.editing][id] = amount;
    return { status: 204 };
  };
  return {
    ...familyViewsRoutes(familyOf('Couple')),
    '/api/categories': { json: FAMILY_CATEGORIES },
    '/api/budget': (_, query) => ({ json: ownMonth(query.get('month') ?? '', edits) }),
    '/api/budget/family': (_, query) => ({ json: familyMonth(query.get('month') ?? '', edits) }),
    'PUT /api/budget/total': put('total'),
    'PUT /api/budget/groups/{id}': (body, _, params) => put(params.id ?? '')(body),
    'PUT /api/budget/categories/{id}': (body, _, params) => put(params.id ?? '')(body),
    '/api/jars': { json: [] },
    '/api/push/key': { json: { publicKey: null } },
  };
}
