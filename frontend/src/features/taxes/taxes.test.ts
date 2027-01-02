import { describe, expect, it } from 'vitest';
import { freeOf, linesOf } from '../budget/budget';
import { toMonthBudget } from '../budget/budgetApi';
import {
  dueDateOf,
  esvIn,
  parseTaxValue,
  periodEnd,
  quarterName,
  quarterOf,
  taxValueText,
} from './taxes';
import { toSettings } from './taxesApi';
import { monthWithTaxes, TAX_SETTINGS } from './taxesTestData';
import { paysTax, quarterToPay } from './taxSettings';

describe('the taxes’ dates (F-039)', () => {
  it('finds the last month of the quarter or the month a day is in', () => {
    expect(periodEnd('Quarter', '2026-11-05')).toBe('2026-12');
    expect(periodEnd('Quarter', '2027-01-31')).toBe('2027-03');
    expect(periodEnd('Month', '2026-11-05')).toBe('2026-11');
  });

  it('puts a due date in the month after the period, on its day or the month’s last', () => {
    expect(dueDateOf({ day: 19, monthsAfter: 2 }, '2026-12')).toBe('2027-02-19');
    expect(dueDateOf({ day: 31, monthsAfter: 2 }, '2026-12')).toBe('2027-02-28');
    expect(dueDateOf({ day: 20, monthsAfter: 1 }, '2026-12')).toBe('2027-01-20');
  });

  it('names a quarter by its months and finds the quarter of a day', () => {
    expect(quarterName('2026-10-01')).toBe('Oct–Dec 2026');
    expect(quarterOf('2026-11-30')).toBe('2026-10-01');
    expect(quarterOf('2027-01-01')).toBe('2027-01-01');
  });

  it('keeps ЄСВ at the latest known year’s sum', () => {
    expect(esvIn(2026)).toBe(1_902);
    expect(esvIn(2027)).toBe(2_100);
    expect(esvIn(2030)).toBe(2_100);
  });
});

describe('a tax’s typed value (F-039)', () => {
  it('reads a percentage with a point or a comma, and a sum whole', () => {
    expect(parseTaxValue('1.5', 'Percent')).toBe(1.5);
    expect(parseTaxValue('2,25', 'Percent')).toBe(2.25);
    expect(parseTaxValue('5', 'Percent')).toBe(5);
    expect(parseTaxValue('5.', 'Percent')).toBe(5);
    expect(parseTaxValue('1.2.3', 'Percent')).toBeNull();
    expect(parseTaxValue('', 'Percent')).toBeNull();
    expect(parseTaxValue('1 902', 'Fixed')).toBe(1_902);
  });

  it('shows a percentage as it is and a sum with spaces', () => {
    expect(taxValueText(1.5, 'Percent')).toBe('1.5');
    expect(taxValueText(1_902, 'Fixed')).toBe('1 902');
  });
});

describe('a tax payment (F-039)', () => {
  const settings = toSettings(TAX_SETTINGS);
  const lastQuarter = settings.quarters[1]?.quarter ?? '';
  const thisQuarter = settings.quarters[0]?.quarter ?? '';

  it('draws from the quarter before while it is open, else from its own', () => {
    expect(quarterToPay(settings, `${thisQuarter.slice(0, 7)}-20`)).toBe(lastQuarter);
    const closed = {
      ...settings,
      quarters: settings.quarters.map((quarter) =>
        quarter.quarter === lastQuarter ? { ...quarter, closedOn: '2026-01-01' } : quarter,
      ),
    };
    expect(quarterToPay(closed, `${thisQuarter.slice(0, 7)}-20`)).toBe(thisQuarter);
  });

  it('is an expense in the tax category, for someone with a Taxes jar', () => {
    expect(paysTax(settings, 'group-2-7')).toBe(true);
    expect(paysTax(settings, 'group-2-1')).toBe(false);
    expect(paysTax({ ...settings, reserveJarId: null }, 'group-2-7')).toBe(false);
    expect(paysTax(null, 'group-2-7')).toBe(false);
  });
});

describe('the month’s taxes on the Budget page (F-039)', () => {
  const data = toMonthBudget(monthWithTaxes('2026-12'));
  const lines = linesOf(data);
  const home = lines.groups.find((group) => group.id === 'g-home');

  it('plans and counts as done in the tax category’s row what goes into the Taxes jar', () => {
    const tax = home?.categories.find((category) => category.id === 'c-tax');
    expect(tax).toMatchObject({ budget: 5_022, spent: 5_022, left: 0 });
    // Rent 18 000 of 18 000, and the taxes
    expect(home).toMatchObject({ budget: 23_000, spent: 18_000 + 5_022 });
    expect(lines.taxReserve).toBe(5_022);
  });

  it('comes out of what’s left of the month, as the saved money says (B-054)', () => {
    expect(lines.total.intoJars).toBe(5_022);
    expect(lines.total.left).toBe(data.saved.leftOfBudgets);
  });

  it('leaves nothing of it still to spend, and that much less free', () => {
    // Home expenses without its own budget: its categories' budgets make it
    const month = monthWithTaxes('2026-12');
    const plain = toMonthBudget({
      ...month,
      groups: month.groups.map((group) =>
        group.id === 'g-home' ? { ...group, budget: null } : group,
      ),
    });
    const free = freeOf(linesOf(plain));
    const without = freeOf(linesOf({ ...plain, tax: null }));
    expect(free?.notYet).toBe(without?.notYet);
    expect(free?.spentIn).toBe((without?.spentIn ?? 0) + 5_022);
    expect(free?.free).toBe((without?.free ?? 0) - 5_022);
  });
});
