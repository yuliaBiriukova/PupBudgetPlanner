import type { ImportItem, ImportPreview } from './importsApi';

const uah = (amount: number) => ({ currency: 'UAH', amount });
const usd = (amount: number) => ({ currency: 'USD', amount });

const LAST_YEAR = [
  [62_000, 38_450],
  [62_000, 35_120],
  [62_000, 41_980],
  [64_500, 36_700],
  [64_500, 52_310],
  [64_500, 39_840],
  [64_500, 61_250],
  [64_500, 44_090],
  [66_000, 40_560],
  [66_000, 37_920],
  [66_000, 43_180],
  [81_000, 72_640],
] as const;
const total = (index: 0 | 1) => LAST_YEAR.reduce((sum, month) => sum + month[index], 0);

/**
 * A made-up file of two years as the API reads it: a year in hryvnias, and one with dollars too; three categories the
 * person doesn't have, a skipped cell, and a month with transactions added by hand.
 */
export const PREVIEW: ImportPreview = {
  years: [
    {
      year: 2025,
      months: LAST_YEAR.map(([income, expenses], index) => ({
        month: index + 1,
        income: [uah(income)],
        expenses: [uah(expenses)],
      })),
      income: [uah(total(0))],
      expenses: [uah(total(1))],
    },
    {
      year: 2026,
      months: [
        { month: 1, income: [uah(66_000), usd(300)], expenses: [uah(42_800), usd(45)] },
        { month: 2, income: [], expenses: [uah(39_150)] },
      ],
      income: [uah(66_000), usd(300)],
      expenses: [uah(81_950), usd(45)],
    },
  ],
  entries: 214,
  matched: 21,
  missing: [
    { group: 'Daily living', category: 'Coffee', kind: 'Expense' },
    { group: 'Car', category: 'Fuel', kind: 'Expense' },
    { group: 'Income', category: 'Freelance', kind: 'Income' },
  ],
  skipped: [{ year: 2025, month: 3, category: 'Clothing', value: '?', reason: 'NotANumber' }],
  byHand: [{ year: 2026, month: 2, transactions: 12 }],
};

export const IMPORTED: ImportItem = {
  id: '0f0e9d5a-6a3f-4a55-9f0a-3a1c3a7f1c01',
  fileName: 'Home budget.xlsx',
  years: [2025, 2026],
  entries: 214,
  createdAt: '2026-11-03T09:15:00Z',
};
