import { describe, expect, it } from 'vitest';
import {
  budgetText,
  freeOf,
  leftFor,
  linesOf,
  newOverflows,
  overflowsOf,
  parseBudget,
  planOf,
  shiftMonth,
  tightest,
  withBudget,
} from './budget';
import { toMonthBudget, type BudgetJar } from './budgetApi';
import {
  monthInDollars,
  monthWithLongLists,
  monthWithRentInDollars,
  monthWithSpendingOutsideThePlan,
  notPlannedMonth,
  plannedMonth,
} from './budgetTestData';

const data = toMonthBudget(plannedMonth('2026-11'));

describe('a month’s lines', () => {
  it('give each level its budget, spent and left; a group without its own counts its categories’', () => {
    const lines = linesOf(data);

    expect(lines.total).toMatchObject({ budget: 50_000, spent: 31_482, left: 18_518 });
    const daily = lines.groups.find((g) => g.id === 'g-daily');
    expect(daily).toMatchObject({ own: 22_000, inside: 16_500, budget: 22_000, left: 9_714 });
    expect(daily?.categories.find((c) => c.id === 'c-eating')?.left).toBe(-607);
    const subs = lines.groups.find((g) => g.id === 'g-subs');
    expect(subs).toMatchObject({ own: null, inside: 500, budget: 500, left: 0 });
    // Home 23 000 + Daily 22 000 + Entertainment 2 000 + Subscriptions' 500
    expect(lines.planned).toBe(47_500);
    expect(lines.unplanned).toBe(2_500);
    expect(lines.isEmpty).toBe(false);
  });

  it('leave the jars’ plan out of what is in no group (F-034)', () => {
    const lines = linesOf({
      ...data,
      jars: [
        {
          id: 'j-car',
          name: 'Car',
          icon: 'Car',
          color: 'Blue',
          currency: 'UAH',
          planned: 2_000,
          setAside: 500,
          isClosed: false,
          planOrder: 0,
        },
      ],
    });

    expect(lines.jarsPlanned).toBe(2_000);
    expect(lines.unplanned).toBe(500);
    // Not spending: what's left of the month stays
    expect(lines.total.left).toBe(18_518);
    expect(planOf({ ...data, jars: [] }).jars).toEqual({});
  });

  it('count a jar in another currency in the month’s at today’s rate, and one without a rate as nothing (I-039)', () => {
    const cushion = {
      id: 'j-cushion',
      name: 'Dollar cushion',
      icon: 'Coins' as const,
      color: 'Gray' as const,
      currency: 'USD',
      planned: 50,
      setAside: 0,
      isClosed: false,
      planOrder: 0,
    };
    const withCushion = { ...data, jars: [cushion] };

    expect(planOf(withCushion).jars).toEqual({ 'j-cushion': 2_067.5 });
    expect(linesOf(withCushion).jarsPlanned).toBe(2_067.5);
    expect(linesOf({ ...withCushion, jarRates: {} }).jarsPlanned).toBe(0);
  });

  it('take the month’s jar money out of what’s left of it, and show it over past that (I-043)', () => {
    // 50 000 planned, 31 482 spent, 15 000 put into jars: 3 518 left
    const withJars = { ...data, saved: { ...data.saved, intoJars: 15_000 } };
    expect(linesOf(withJars).total).toMatchObject({
      budget: 50_000,
      spent: 31_482,
      intoJars: 15_000,
      left: 3_518,
    });
    // A category without a budget in a group without one shows the month's, jars counted
    expect(leftFor(linesOf(withJars), 'c-doctor')).toMatchObject({ of: 'total', left: 3_518 });

    // 10 000 more into jars: 6 482 over, as any other over
    const over = { ...data, saved: { ...data.saved, intoJars: 25_000 } };
    expect(linesOf(over).total.left).toBe(-6_482);
    // Jar money planned but not put in yet doesn't count: only what the API says went in
    expect(linesOf(data).total).toMatchObject({ intoJars: 0, left: 18_518 });
  });

  it('are empty for a month not planned', () => {
    expect(linesOf(toMonthBudget(notPlannedMonth('2026-12', '2026-11'))).isEmpty).toBe(true);
  });

  it('put every planned budget closest to running out first, groups with their own among them (I-038)', () => {
    expect(tightest(linesOf(data)).map((c) => c.name)).toEqual([
      'Eating out', // over
      'Rent', // 0 left, in the order of the page
      'Phone',
      'Music & streaming',
      'Home expenses', // the group's own 23 000, 5 000 left
      'Daily living',
      'Food',
      'Transportation',
      'Entertainment',
    ]);
  });

  it('put the most over first, then every overspent one before those with 0 left (I-038)', () => {
    const month = toMonthBudget({
      ...plannedMonth('2026-11'),
      groups: [
        {
          id: 'g-car',
          name: 'Car',
          budget: 4_000,
          spent: 5_000,
          unbudgeted: 0,
          categories: [
            { id: 'c-insurance', name: 'Car insurance', budget: 1_638, spent: 1_638 },
            { id: 'c-fuel', name: 'Fuel', budget: 1_000, spent: 1_100 },
          ],
        },
        {
          id: 'g-home',
          name: 'Home expenses',
          budget: null,
          spent: 300,
          unbudgeted: 0,
          categories: [
            { id: 'c-bills', name: 'Bills', budget: 0, spent: 0 },
            { id: 'c-rent', name: 'Rent', budget: 10_000, spent: 300 },
            { id: 'c-salon', name: 'Salon', budget: 0, spent: 50 },
          ],
        },
      ],
    });

    // Salon spent in a budget of 0; Car 25 % over; Fuel 10 % over; then 0 left; Home without its own isn't a row
    expect(tightest(linesOf(month)).map((c) => c.name)).toEqual([
      'Salon',
      'Car',
      'Fuel',
      'Car insurance',
      'Bills',
      'Rent',
    ]);
  });
});

describe('a category’s budget in another currency (I-041)', () => {
  const dollars = toMonthBudget(monthWithRentInDollars('2026-11'));

  it('shows in its currency and counts in its group and the rules at today’s rate', () => {
    const home = linesOf(dollars).groups.find((g) => g.id === 'g-home');
    expect(home?.categories.find((c) => c.id === 'c-rent')).toMatchObject({
      budget: 500,
      spent: 350,
      left: 150,
      currency: 'USD',
      inMonth: 20_675,
    });
    expect(home?.inside).toBe(20_675);
    expect(planOf(dollars).categories['c-rent']).toBe(20_675);
    // $600 is 24 810 ₴: more than Home expenses' 23 000
    const plan = planOf(dollars);
    expect(
      newOverflows(
        plan,
        withBudget(plan, { kind: 'category', id: 'c-rent' }, 600 * 41.35),
        dollars,
      ),
    ).toEqual([expect.objectContaining({ groupId: 'g-home', budget: 23_000 })]);
  });

  it('gives the quick-add form its left in its currency', () => {
    expect(leftFor(linesOf(dollars), 'c-rent')).toEqual({
      of: 'category',
      name: 'Rent',
      budget: 500,
      left: 150,
      currency: 'USD',
    });
  });

  it('counts as nothing without a rate today, as the API does', () => {
    expect(planOf({ ...dollars, lineRates: {}, jarRates: {} }).categories['c-rent']).toBe(0);
    expect(
      linesOf({ ...dollars, lineRates: {}, jarRates: {} }).groups[0]?.categories.find(
        (c) => c.id === 'c-rent',
      )?.inMonth,
    ).toBeNull();
  });
});

describe('the total and a group’s budget in another currency (I-042)', () => {
  const dollars = toMonthBudget(monthInDollars('2026-11'));

  it('count in the month’s currency at today’s rate, the total keeping what it is in dollars', () => {
    const lines = linesOf(dollars);

    expect(lines.total).toMatchObject({
      budget: 53_755,
      spent: 31_482,
      left: 53_755 - 31_482,
      kept: { currency: 'USD', budget: 1_300, spent: 760, left: 540 },
    });
    expect(lines.groups.find((g) => g.id === 'g-daily')).toMatchObject({
      own: 600,
      budget: 600,
      spent: 300,
      left: 300,
      currency: 'USD',
      inMonth: 24_810,
    });
    expect(lines.planned).toBe(50_310);
    expect(lines.unplanned).toBe(53_755 - 50_310);
    expect(planOf(dollars)).toMatchObject({ total: 53_755, groups: { 'g-daily': 24_810 } });
  });

  it('give the quick-add form a group’s left in its currency, and the month’s in the month’s', () => {
    expect(leftFor(linesOf(dollars), 'c-clothing')).toEqual({
      of: 'group',
      name: 'Daily living',
      budget: 600,
      left: 300,
      currency: 'USD',
    });
    expect(leftFor(linesOf(dollars), 'c-doctor')).toEqual({
      of: 'total',
      name: '',
      budget: 53_755,
      left: 53_755 - 31_482,
    });
  });

  it('take the month’s jar money out of what’s left in dollars too, at today’s rate (I-043)', () => {
    // $1 300 at 41.35; 4 135 ₴ into jars is $100
    const lines = linesOf({ ...dollars, saved: { ...dollars.saved, intoJars: 4_135 } });

    expect(lines.total).toMatchObject({
      left: 53_755 - 31_482 - 4_135,
      kept: { left: 540 - 100 },
      intoJars: 4_135,
    });
  });

  it('keep no dollars on a total in the month’s currency', () => {
    expect(linesOf(data).total.kept).toBeNull();
  });

  it('are refused for what doesn’t fit at today’s rate', () => {
    const plan = planOf(dollars);
    // $1 200 is 49 620 ₴: less than the 50 310 ₴ the groups take
    expect(newOverflows(plan, withBudget(plan, { kind: 'total' }, 1_200 * 41.35), dollars)).toEqual(
      [expect.objectContaining({ groupId: null, inside: 50_310 })],
    );
  });
});

describe('each level fits within the one above it', () => {
  const plan = planOf(data);

  it('holds for the month as planned', () => {
    expect(overflowsOf(plan, data)).toEqual([]);
  });

  it('says by how much a group’s categories go over it', () => {
    const next = withBudget(plan, { kind: 'category', id: 'c-eating' }, 9_000);

    expect(newOverflows(plan, next, data)).toEqual([
      { groupId: 'g-daily', name: 'Daily living', inside: 23_500, budget: 22_000 },
    ]);
  });

  it('counts a group without its own budget with its categories’ sum in the total', () => {
    const next = withBudget(plan, { kind: 'category', id: 'c-phone' }, 3_000);

    expect(newOverflows(plan, next, data)).toEqual([
      { groupId: null, name: '', inside: 50_200, budget: 50_000, jars: 0 },
    ]);
  });

  it('counts the jars planned in the month within its total, beside the groups (F-034)', () => {
    // 47 500 for the groups leaves 2 500: a jar of 3 000 goes 500 over
    const next = withBudget(plan, { kind: 'jar', id: 'j-car' }, 3_000);

    expect(newOverflows(plan, next, data)).toEqual([
      { groupId: null, name: '', inside: 50_500, budget: 50_000, jars: 3_000 },
    ]);
    expect(newOverflows(plan, withBudget(plan, { kind: 'jar', id: 'j-car' }, 2_500), data)).toEqual(
      [],
    );
  });

  it('blocks lowering the total below the groups, and lets a level already over be put right', () => {
    expect(newOverflows(plan, withBudget(plan, { kind: 'total' }, 40_000), data)).toHaveLength(1);
    const over = withBudget(plan, { kind: 'category', id: 'c-eating' }, 9_000);
    const better = withBudget(over, { kind: 'category', id: 'c-eating' }, 8_000);
    expect(newOverflows(over, better, data)).toEqual([]);
  });

  it('removes a budget with none', () => {
    const next = withBudget(plan, { kind: 'group', id: 'g-daily' }, null);
    expect(next.groups).not.toHaveProperty('g-daily');
    expect(next.groups['g-home']).toBe(23_000);
  });
});

describe('what the quick-add form shows (Q-015)', () => {
  const lines = linesOf(data);

  it('is the category’s own left, else its group’s, else the month’s', () => {
    expect(leftFor(lines, 'c-eating')).toEqual({
      of: 'category',
      name: 'Eating out',
      budget: 2_000,
      left: -607,
    });
    expect(leftFor(lines, 'c-clothing')).toEqual({
      of: 'group',
      name: 'Daily living',
      budget: 22_000,
      left: 9_714,
    });
    expect(leftFor(lines, 'c-doctor')).toEqual({
      of: 'total',
      name: '',
      budget: 50_000,
      left: 18_518,
    });
  });

  it('is nothing for an income category or in a month not planned', () => {
    expect(leftFor(lines, 'c-salary')).toBeNull();
    expect(leftFor(linesOf(toMonthBudget(notPlannedMonth('2026-12', null))), 'c-food')).toBeNull();
  });
});

describe('the month’s free money (I-051)', () => {
  const car: BudgetJar = {
    id: 'j-car',
    name: 'Car',
    icon: 'Car',
    color: 'Blue',
    currency: 'UAH',
    planned: 3_000,
    setAside: 0,
    isClosed: false,
    planOrder: 0,
  };

  it('is the budget less what’s planned, the jars and what was spent beyond the plan', () => {
    // 62 000 budget, 49 100 planned in groups, 3 000 for the Car jar; 4 720 spent in categories no budget covers and
    // 807 over three categories' budgets
    const long = toMonthBudget(monthWithLongLists('2026-11'));
    const sum = freeOf(linesOf({ ...long, total: 62_000, jars: [car] }));

    expect(sum).toMatchObject({
      budget: 62_000,
      planned: 49_100,
      jars: 3_000,
      outside: 4_720,
      overLines: 807,
      beyond: 5_527,
      spentIn: 36_255,
      notYet: 15_845,
      free: 4_373,
    });
  });

  it('goes below zero when the plan and the spending beyond it come to more than the budget', () => {
    // The same month in 50 000 without the jar: 49 100 + 5 527 = 54 627
    const sum = freeOf(linesOf(toMonthBudget(monthWithLongLists('2026-11'))));

    expect(sum?.free).toBe(-4_627);
    expect(sum?.notYet).toBe(12_845);
  });

  it('counts a group with its own budget as one line: a category over its budget inside it takes nothing more', () => {
    // Eating out is 607 over its 2 000, within Daily living's 22 000; nothing is spent outside a budget
    const sum = freeOf(linesOf(data));

    expect(sum).toMatchObject({
      overLines: 0,
      outside: 0,
      beyond: 0,
      spentIn: 31_482,
      free: 2_500,
    });
  });

  it('lowers the free money by spending in categories without a budget, without calling it over', () => {
    // Software, 150 without a budget in Subscriptions, a group without its own
    const sum = freeOf(linesOf(toMonthBudget(monthWithSpendingOutsideThePlan('2026-11'))));

    expect(sum).toMatchObject({ outside: 150, overLines: 0, free: 2_350 });
  });

  it('is nothing for a month without a budget', () => {
    expect(freeOf(linesOf(toMonthBudget(notPlannedMonth('2026-12', null))))).toBeNull();
  });
});

describe('months and amounts', () => {
  it('step a month', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  });

  it('read a typed budget and write it back with spaces', () => {
    expect(parseBudget('13 000')).toBe(13_000);
    expect(parseBudget('12,5x')).toBe(125);
    expect(parseBudget('')).toBeNull();
    expect(budgetText(13_000)).toBe('13 000');
    expect(budgetText(null)).toBe('');
  });
});
