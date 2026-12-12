import type { components } from '../../shared/api/schema';
import { ANDRIY_ID, OLENA_ID } from '../family/familyTestData';
import { plannedMonth } from './budgetTestData';

type FamilyMonthBudget = components['schemas']['FamilyMonthBudget'];
type MonthBudget = components['schemas']['MonthBudget'];

const PEOPLE = [
  { id: OLENA_ID, name: 'Olena', isYou: true, hasLeft: false },
  { id: ANDRIY_ID, name: 'Andriy', isYou: false, hasLeft: false },
];

/**
 * The family's month (F-036's final prototype) as Olena sees it, in a family with Andriy: 60 000 in total; Home expenses
 * 25 000 (Rent 18 000, all Andriy's; Bills 5 000), Daily living without its own budget (Food 14 000, the category also in
 * Olena's own plan, as `plannedMonth`'s `c-food`; Eating out 3 000). Ids are Olena's copies, as the API sends them.
 */
export function familyMonth(month: string, { andriyKeeps = false } = {}): FamilyMonthBudget {
  const data: MonthBudget = {
    ...plannedMonth(month),
    total: 60_000,
    spent: 33_100,
    // Both of them earned 41 000 so far (B-033)
    income: 41_000,
    jars: [],
    // What's left of the family's budget (I-043), and its income minus expenses (B-033)
    saved: { leftOfBudgets: 60_000 - 33_100, net: 41_000 - 33_100, intoJars: 0 },
    jarRates: {},
    lineRates: {},
    groups: [
      {
        id: 'g-home',
        name: 'Home expenses',
        budget: 25_000,
        spent: 21_640,
        unbudgeted: 0,
        categories: [
          { id: 'c-rent', name: 'Rent', budget: 18_000, spent: 18_000 },
          { id: 'c-bills', name: 'Bills', budget: 5_000, spent: 3_640 },
        ],
      },
      {
        id: 'g-daily',
        name: 'Daily living',
        budget: null,
        spent: 11_460,
        unbudgeted: 0,
        categories: [
          { id: 'c-food', name: 'Food', budget: 14_000, spent: 9_860 },
          { id: 'c-eating', name: 'Eating out', budget: 3_000, spent: 1_600 },
        ],
      },
    ],
  };
  return {
    inFamily: true,
    month: data,
    people: PEOPLE,
    splits: [
      { id: 'g-home', spent: [1_840, 19_800] },
      { id: 'c-rent', spent: [0, 18_000] },
      { id: 'c-bills', spent: [1_840, 1_800] },
      { id: 'g-daily', spent: [3_400, 8_060] },
      { id: 'c-food', spent: [2_140, 7_720] },
      { id: 'c-eating', spent: [1_260, 340] },
    ],
    totalSplit: [5_240, 27_860],
    privateMoneyOf: andriyKeeps ? [ANDRIY_ID] : [],
  };
}

/**
 * The family's month with Daily living not planned (I-046): its 9 860 ₴ on Food and 1 600 ₴ eating out were spent in
 * categories without a budget, so they show in *Spent outside the plan*.
 */
export function familyMonthWithSpendingOutsideThePlan(month: string): FamilyMonthBudget {
  const planned = familyMonth(month);
  return {
    ...planned,
    month: {
      ...planned.month,
      groups: planned.month.groups.map((group) =>
        group.id === 'g-daily'
          ? {
              ...group,
              budget: null,
              spent: 0,
              unbudgeted: group.categories.reduce((sum, c) => sum + Number(c.spent), 0),
              categories: group.categories.map((c) => ({ ...c, budget: null })),
            }
          : group,
      ),
    },
  };
}

/** The family's month not planned yet; `from` the family's last planned month, if any. */
export function familyNotPlanned(month: string, from: string | null): FamilyMonthBudget {
  const planned = familyMonth(month);
  return {
    ...planned,
    month: {
      ...planned.month,
      planned: false,
      startFrom: from,
      startFromTotal: from == null ? null : Number(planned.month.total),
      total: null,
      groups: planned.month.groups.map((group) => ({
        ...group,
        budget: null,
        spent: group.categories.reduce((sum, c) => sum + Number(c.spent), 0),
        categories: group.categories.map((c) => ({ ...c, budget: null })),
      })),
    },
  };
}
