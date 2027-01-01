import type { components } from '../../shared/api/schema';
import { shiftMonth, thisMonth } from '../budget/budget';
import { plannedMonth } from '../budget/budgetTestData';
import { familyMonth } from '../budget/familyBudgetTestData';
import { ANDRIY_ID, OLENA_ID } from '../family/familyTestData';
import { JARS } from '../jars/jarsTestData';
import { quarterOf } from './taxes';

type Schemas = components['schemas'];

/** The quarter this month is in, and the one before it (first days, `2026-10-01`). */
export const THIS_QUARTER = quarterOf(`${thisMonth()}-01`);
export const LAST_QUARTER = quarterOf(`${shiftMonth(THIS_QUARTER.slice(0, 7), -3)}-01`);
const months = (quarter: string) => [0, 1, 2].map((i) => shiftMonth(quarter.slice(0, 7), i));
const dueAfter = (quarter: string, after: number, day: number) =>
  `${shiftMonth(quarter.slice(0, 7), 2 + after)}-${String(day)}`;

/** The Ukrainian preset (F-039): the single tax and the military levy, ЄСВ at 2026's sum; all quarterly. */
export const PRESET_TAXES: Schemas['TaxItem'][] = [
  {
    id: 'tax-single',
    name: 'Single tax',
    kind: 'Percent',
    value: 5,
    paid: 'Quarter',
    due: { day: 19, monthsAfter: 2 },
    yearly: false,
    paidNow: null,
  },
  {
    id: 'tax-levy',
    name: 'Military levy',
    kind: 'Percent',
    value: 1,
    paid: 'Quarter',
    due: { day: 19, monthsAfter: 2 },
    yearly: false,
    paidNow: null,
  },
  {
    id: 'tax-esv',
    name: 'ЄСВ',
    kind: 'Fixed',
    value: 1_902,
    paid: 'Quarter',
    due: { day: 20, monthsAfter: 1 },
    yearly: true,
    paidNow: null,
  },
];

/**
 * Olena's tax settings: the preset, income into Mono black taxed, the tax category Tax (Home expenses), and the Taxes
 * jar with two quarters: the last one, still open until its due dates, set aside 15 066 ₴ and half paid; this one so
 * far 5 022 ₴ (52 000 ₴ of taxed income this month).
 */
export const TAX_SETTINGS: Schemas['TaxSettingsItem'] = {
  taxes: PRESET_TAXES,
  taxedAccounts: ['mono'],
  taxedCategories: [],
  categoryId: 'group-2-7',
  reserveJarId: 'jar-taxes',
  quarters: [
    {
      quarter: THIS_QUARTER,
      months: months(THIS_QUARTER).map((month, i) => ({ month, amount: i === 0 ? 5_022 : 0 })),
      setAside: 5_022,
      paid: 0,
      left: 5_022,
      payments: [],
      due: [
        { date: dueAfter(THIS_QUARTER, 1, 20), taxes: ['ЄСВ'] },
        { date: dueAfter(THIS_QUARTER, 2, 19), taxes: ['Single tax', 'Military levy'] },
      ],
      closedOn: null,
      closedByHand: false,
      released: 0,
    },
    {
      quarter: LAST_QUARTER,
      months: months(LAST_QUARTER).map((month) => ({ month, amount: 5_022 })),
      setAside: 15_066,
      paid: 5_706,
      left: 9_360,
      payments: [
        {
          transactionId: 'tr-esv',
          date: `${THIS_QUARTER.slice(0, 7)}-15`,
          amount: 5_706,
          fromReserve: 5_706,
          takenOut: false,
        },
      ],
      due: [
        { date: dueAfter(LAST_QUARTER, 1, 20), taxes: ['ЄСВ'] },
        { date: dueAfter(LAST_QUARTER, 2, 19), taxes: ['Single tax', 'Military levy'] },
      ],
      closedOn: null,
      closedByHand: false,
      released: 0,
    },
  ],
  quarterToPay: LAST_QUARTER,
};

/** Someone without taxes: the page offers the preset. */
export const NO_TAXES: Schemas['TaxSettingsItem'] = {
  taxes: [],
  taxedAccounts: [],
  taxedCategories: [],
  categoryId: null,
  reserveJarId: null,
  quarters: [],
  quarterToPay: null,
};

/** The Taxes jar as the Jars page has it: the quarters' money on Mono black. */
export const TAXES_JAR: Schemas['JarItem'] = {
  ...JARS[0],
  id: 'jar-taxes',
  name: 'Taxes',
  icon: 'Coins',
  color: 'Gray',
  currency: 'UAH',
  goal: null,
  by: null,
  note: null,
  saved: 14_382,
  places: [
    {
      accountId: 'mono',
      accountName: 'Mono black',
      accountCurrency: 'UAH',
      amount: 14_382,
      accountAmount: 14_382,
    },
  ],
  history: [],
  plannedThisMonth: null,
  setAsideThisMonth: 0,
  family: null,
  isTaxReserve: true,
  closedAt: null,
};

/**
 * A planned month with its taxes (F-039): 52 000 ₴ of taxed income, 6% and ЄСВ, all quarterly, so 5 022 ₴ goes into the
 * Taxes jar; the tax category Tax is in Home expenses.
 */
export function monthWithTaxes(month: string): Schemas['MonthBudget'] {
  const planned = plannedMonth(month);
  return {
    ...planned,
    // Both less the taxes (B-054)
    saved: {
      ...planned.saved,
      leftOfBudgets: Number(planned.saved.leftOfBudgets) - 5_022,
      net: Number(planned.saved.net) - 5_022,
      toTaxes: 5_022,
    },
    groups: planned.groups.map((group) =>
      group.id === 'g-home'
        ? {
            ...group,
            categories: [...group.categories, { id: 'c-tax', name: 'Tax', budget: null, spent: 0 }],
          }
        : group,
    ),
    tax: {
      categoryId: 'c-tax',
      parts: [
        { name: 'Single tax', kind: 'Percent', value: 5, paid: 'Quarter', amount: 2_600 },
        { name: 'Military levy', kind: 'Percent', value: 1, paid: 'Quarter', amount: 520 },
        { name: 'ЄСВ', kind: 'Fixed', value: 1_902, paid: 'Quarter', amount: 1_902 },
      ],
      rate: 6,
      taxedIncome: 52_000,
      expected: null,
      onExpected: false,
      worked: 5_022,
      byHand: null,
      total: 5_022,
      intoReserve: 5_022,
      thisMonth: 0,
      members: null,
    },
  };
}

/** A member's part of the family's taxes (B-035): the preset on this taxed income. */
function memberTax(personId: string, income: number): Schemas['MemberTaxLine'] {
  const parts: Schemas['MonthTaxPartLine'][] = [
    { name: 'Single tax', kind: 'Percent', value: 5, paid: 'Quarter', amount: income * 0.05 },
    { name: 'Military levy', kind: 'Percent', value: 1, paid: 'Quarter', amount: income * 0.01 },
    { name: 'ЄСВ', kind: 'Fixed', value: 1_902, paid: 'Quarter', amount: 1_902 },
  ];
  return {
    personId,
    total: income * 0.06 + 1_902,
    income,
    onExpected: false,
    byHand: false,
    parts,
  };
}

/** The family's month with the taxes of Olena (5 022 ₴) and Andriy (3 000 ₴), in Home expenses. */
export function familyMonthWithTaxes(month: string): Schemas['FamilyMonthBudget'] {
  const family = familyMonth(month);
  const own = monthWithTaxes(month);
  const members = [memberTax(OLENA_ID, 52_000), memberTax(ANDRIY_ID, 18_300)];
  return {
    ...family,
    month: {
      ...family.month,
      saved: {
        ...family.month.saved,
        leftOfBudgets: Number(family.month.saved.leftOfBudgets) - 8_022,
        net: Number(family.month.saved.net) - 8_022,
        toTaxes: 8_022,
      },
      groups: family.month.groups.map((group) =>
        group.id === 'g-home'
          ? {
              ...group,
              categories: [
                ...group.categories,
                { id: 'c-tax', name: 'Tax', budget: null, spent: 0 },
              ],
            }
          : group,
      ),
      tax: own.tax && {
        ...own.tax,
        parts: members.flatMap((member) => member.parts),
        rate: 0,
        taxedIncome: 70_300,
        worked: 8_022,
        total: 8_022,
        intoReserve: 8_022,
        members,
      },
    },
  };
}
