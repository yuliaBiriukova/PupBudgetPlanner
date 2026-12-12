import type { components } from '../../shared/api/schema';

type MonthBudget = components['schemas']['MonthBudget'];

/**
 * A month as the API sends it (F-033's final prototype): 50 000 in total; Home expenses 23 000 (Rent 18 000, all spent);
 * Daily living 22 000 (Food 13 000, Eating out 2 000 and over, Transportation 1 500, Clothing without a budget);
 * Entertainment 2 000 with no category budgets; Subscriptions without its own budget (Phone 300, Music 200); Health
 * with nothing planned or spent.
 */
export function plannedMonth(month: string): MonthBudget {
  return {
    month,
    currency: 'UAH',
    planned: true,
    startFrom: null,
    total: 50_000,
    spent: 31_482,
    ratesMissing: false,
    // F-034: the month’s income, no jars planned; B-032: left of the budget is the total less all spending
    income: 52_000,
    jars: [],
    saved: { leftOfBudgets: 50_000 - 31_482, net: 52_000 - 31_482, intoJars: 0 },
    // I-039: the person's dollar jar at today's rate
    jarRates: { USD: 41.35 },
    lineRates: {},
    groups: [
      {
        id: 'g-home',
        name: 'Home expenses',
        budget: 23_000,
        spent: 18_000,
        unbudgeted: 0,
        categories: [
          { id: 'c-rent', name: 'Rent', budget: 18_000, spent: 18_000 },
          { id: 'c-bills', name: 'Bills', budget: null, spent: 0 },
        ],
      },
      {
        id: 'g-daily',
        name: 'Daily living',
        budget: 22_000,
        spent: 12_286,
        unbudgeted: 0,
        categories: [
          { id: 'c-food', name: 'Food', budget: 13_000, spent: 7_149 },
          { id: 'c-clothing', name: 'Clothing', budget: null, spent: 1_890 },
          { id: 'c-eating', name: 'Eating out', budget: 2_000, spent: 2_607 },
          { id: 'c-transport', name: 'Transportation', budget: 1_500, spent: 640 },
        ],
      },
      {
        id: 'g-fun',
        name: 'Entertainment',
        budget: 2_000,
        spent: 696,
        unbudgeted: 0,
        categories: [{ id: 'c-activities', name: 'Activities', budget: null, spent: 696 }],
      },
      {
        id: 'g-subs',
        name: 'Subscriptions',
        budget: null,
        spent: 500,
        unbudgeted: 0,
        categories: [
          { id: 'c-phone', name: 'Phone', budget: 300, spent: 300 },
          { id: 'c-music', name: 'Music & streaming', budget: 200, spent: 200 },
        ],
      },
      {
        id: 'g-health',
        name: 'Health',
        budget: null,
        spent: 0,
        unbudgeted: 0,
        categories: [{ id: 'c-doctor', name: 'Doctor/Dentist', budget: null, spent: 0 }],
      },
    ],
  };
}

/**
 * The planned month with 150 spent on Software, a category without a budget in Subscriptions (a group without its own
 * budget): the group still reads 500 of 500, and the 150 shows apart under it (I-037). The month and the jars' "left of
 * the budgets" count it.
 */
export function monthWithSpendingOutsideThePlan(month: string): MonthBudget {
  const planned = plannedMonth(month);
  const spent = Number(planned.spent) + 150;
  return {
    ...planned,
    spent,
    saved: { ...planned.saved, net: Number(planned.income) - spent },
    groups: planned.groups.map((group) =>
      group.id === 'g-subs'
        ? {
            ...group,
            unbudgeted: 150,
            categories: [
              ...group.categories,
              { id: 'c-software', name: 'Software', budget: null, spent: 150 },
            ],
          }
        : group,
    ),
  };
}

/** A month never planned; `startFrom` the last planned one, if any. */
export function notPlannedMonth(month: string, startFrom: string | null): MonthBudget {
  const planned = plannedMonth(month);
  return {
    ...planned,
    planned: false,
    startFrom,
    // I-044: the budget Start from … copies
    startFromTotal: startFrom == null ? null : 50_000,
    total: null,
    groups: planned.groups.map((group) => ({
      ...group,
      budget: null,
      categories: group.categories.map((category) => ({ ...category, budget: null })),
    })),
  };
}

/**
 * The month with its 50 000 budget and nothing planned in any group (I-046): all its 31 482 spent in categories without
 * a budget, as the API sends it (I-037: a group without its own budget counts it as `unbudgeted`).
 */
export function monthWithNothingInGroups(month: string): MonthBudget {
  const planned = plannedMonth(month);
  return {
    ...planned,
    groups: planned.groups.map((group) => ({
      ...group,
      budget: null,
      spent: 0,
      unbudgeted: group.categories.reduce((sum, c) => sum + Number(c.spent), 0),
      categories: group.categories.map((category) => ({ ...category, budget: null })),
    })),
  };
}

/**
 * The planned month with Rent planned in dollars (I-041): $500, $350 spent (each expense at its day's rate), counted in
 * Home expenses at today's 41.35 ₴: 20 675 ₴.
 */
export function monthWithRentInDollars(month: string): MonthBudget {
  const planned = plannedMonth(month);
  return {
    ...planned,
    lineRates: { USD: 41.35 },
    groups: planned.groups.map((group) =>
      group.id === 'g-home'
        ? {
            ...group,
            categories: group.categories.map((category) =>
              category.id === 'c-rent'
                ? { ...category, budget: 500, spent: 350, currency: 'USD' }
                : category,
            ),
          }
        : group,
    ),
  };
}

/**
 * The planned month with its total kept in dollars (I-042: a salary in dollars): $1 300, 53 755 ₴ at today's 41.35 ₴,
 * $760 spent against it (each expense at its day's rate); and Daily living's own budget in dollars, $600 (24 810 ₴),
 * $300 spent. The groups take 23 000 + 24 810 + 2 000 + 500 = 50 310 ₴.
 */
export function monthInDollars(month: string): MonthBudget {
  const planned = plannedMonth(month);
  return {
    ...planned,
    total: 1_300,
    totalCurrency: 'USD',
    totalSpent: 760,
    lineRates: { USD: 41.35 },
    groups: planned.groups.map((group) =>
      group.id === 'g-daily' ? { ...group, budget: 600, spent: 300, currency: 'USD' } : group,
    ),
  };
}
