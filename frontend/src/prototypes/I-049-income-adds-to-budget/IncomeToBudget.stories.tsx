import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { expect, within } from 'storybook/test';
import { sectionRoutes } from '../../app/routes';
import { healthQuery } from '../../app/shell/useServerWake';
import { thisMonth } from '../../features/budget/budget';
import { budgetKey } from '../../features/budget/budgetApi';
import { notPlannedMonth, plannedMonth } from '../../features/budget/budgetTestData';
import { familyMonth } from '../../features/budget/familyBudgetTestData';
import { OLENA_ID } from '../../features/family/familyTestData';
import { familyOf, familyViewsRoutes } from '../../features/family/familyViewsFakeApi';
import { JARS } from '../../features/jars/jarsTestData';
import { addDays, today } from '../../features/transactions/days';
import type { Transaction } from '../../features/transactions/transactionsApi';
import { fakePage, fakeSummary } from '../../features/transactions/transactionsFakeApi';
import { categoryId, latestTransactions } from '../../features/transactions/transactionsTestData';
import { MockFetch } from '../../test/mockFetch';
import type { MockRoutes } from '../../test/mockRoutes';
import {
  addedIn,
  BASE,
  IncomeContext,
  sumOf,
  VariantContext,
  type IncomeStore,
  type SavedIncome,
  type Variant,
} from './added';
import { BudgetPage } from './ProtoBudgetPage';
import { AppLayout } from './ProtoAppLayout';

/**
 * I-049 Income adds to the month's budget, three directions on the real app as Olena. Her December is planned at
 * 50 000 ₴; on the 10th her mum gave her 2 000 ₴ (Gifts), already added: the budget is 52 000 ₴. Add an income with the
 * sidebar's *Add* (the phone's +, then +): the form offers *Add to December's budget*, off; on, saving it raises the
 * budget, and the Budget page says where the budget came from. An income on *Mono dollars* is counted at the NBU rate. A
 * row on Transactions opens the gift's form: changing its amount or date changes the raise, deleting it takes it off.
 * `family`: in a family with Andriy whose December is planned too (60 000 ₴): the form adds *Mine / Family* under it,
 * and the lens's Family shows the family's month.
 */
function awakeQueryClient() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(healthQuery.queryKey, true);
  return queryClient;
}

/** The gift, on the 10th (or the month's first day, early in a month). */
function firstIncomes(): SavedIncome[] {
  const month = thisMonth();
  const tenth = `${month}-10`;
  const date = tenth <= today() ? tenth : `${month}-01`;
  const transaction: Transaction = {
    id: 'gift',
    ownerId: OLENA_ID,
    type: 'Income',
    date,
    accountId: 'privat',
    accountName: 'Privat card',
    currency: 'UAH',
    categoryId: categoryId('Gifts', 'Income'),
    categoryName: 'Gifts',
    amount: 2_000,
    note: 'From mom',
  };
  return [
    {
      id: 'gift',
      date,
      amount: 2_000,
      category: 'Gifts',
      note: 'From mom',
      addedTo: 'Mine',
      transaction,
    },
  ];
}

/** The latest transactions, the salary 45 000 ₴ this month, and the incomes saved in the prototype. */
function transactionsOf(incomes: SavedIncome[]): Transaction[] {
  const salary = { ...latestTransactions().find((item) => item.id === 't5') } as Transaction;
  const others = latestTransactions().filter((item) => item.id !== 't5');
  const salaryDay = `${thisMonth()}-01`;
  return [
    ...others,
    { ...salary, amount: 45_000, date: salaryDay < today() ? salaryDay : addDays(today(), 0) },
    ...incomes.map((income) => income.transaction),
  ].sort((a, b) => b.date.localeCompare(a.date));
}

const incomeIn = (incomes: SavedIncome[], month: string) =>
  sumOf(incomes.filter((income) => income.date.startsWith(month)));

/** What the fake API reads: the incomes saved now. */
class Saved {
  current: SavedIncome[];
  constructor(incomes: SavedIncome[]) {
    this.current = incomes;
  }
  keep(incomes: SavedIncome[]) {
    this.current = incomes;
  }
}

function routes(store: Saved, family: boolean): MockRoutes {
  const month = thisMonth();
  let next = 0;
  const saved = (body: unknown, id?: string) => {
    const item = body as Omit<Transaction, 'id' | 'ownerId' | 'accountName' | 'currency'>;
    const account = item.accountId === 'mono-usd' ? ['Mono dollars', 'USD'] : null;
    const known = transactionsOf(store.current).find((t) => t.accountId === item.accountId);
    next += 1;
    return {
      json: {
        transaction: {
          ...item,
          id: id ?? `new-${String(next)}`,
          ownerId: OLENA_ID,
          accountName: account?.[0] ?? known?.accountName ?? 'Privat card',
          currency: account?.[1] ?? known?.currency ?? 'UAH',
          categoryName:
            item.categoryId === categoryId('Gifts', 'Income')
              ? 'Gifts'
              : item.categoryId === categoryId('Salary', 'Income')
                ? 'Salary'
                : item.categoryId === categoryId('Other', 'Income')
                  ? 'Other'
                  : null,
        },
        balances: [],
      },
    };
  };
  return {
    ...familyViewsRoutes(familyOf(family ? 'Couple' : 'No family')),
    '/api/budget': (_, query) => {
      const asked = query.get('month') ?? month;
      if (asked > month) return { json: notPlannedMonth(asked, month) };
      const data = plannedMonth(asked);
      const total = BASE.Mine + sumOf(addedIn(store.current, asked, 'Mine'));
      return {
        json: {
          ...data,
          total,
          income: 45_000 + incomeIn(store.current, asked),
          saved: { ...data.saved, leftOfBudgets: total - Number(data.spent) },
        },
      };
    },
    '/api/budget/family': (_, query) => {
      const asked = query.get('month') ?? month;
      const data = familyMonth(asked);
      const total = BASE.Family + sumOf(addedIn(store.current, asked, 'Family'));
      return {
        json: {
          ...data,
          month: {
            ...data.month,
            total,
            income: 41_000 + incomeIn(store.current, asked),
            saved: { ...data.month.saved, leftOfBudgets: total - Number(data.month.spent) },
          },
        },
      };
    },
    'PUT /api/budget/{part}': { status: 204 },
    'PUT /api/budget/{part}/{id}': { status: 204 },
    '/api/jars': { json: JARS },
    '/api/rates': {
      json: { date: month, status: 'Current', rates: [{ currency: 'USD', rate: 45.53 }] },
    },
    '/api/push/key': { json: { publicKey: null } },
    '/api/transactions': (_, query) => ({ json: fakePage(transactionsOf(store.current), query) }),
    '/api/transactions/summary': (_, query) => ({
      json: fakeSummary(transactionsOf(store.current), query),
    }),
    'POST /api/transactions': (body) => saved(body),
    'PUT /api/transactions/{id}': (body, _, params) => saved(body, params.id),
    'DELETE /api/transactions/{id}': { json: { balances: [] } },
  };
}

function Prototype({
  variant,
  family,
  start,
}: {
  variant: Variant;
  family: boolean;
  start: string;
}) {
  const [client] = useState(awakeQueryClient);
  const [incomes, setIncomes] = useState(firstIncomes);
  // The fake API reads what is saved now
  const [store] = useState(() => new Saved(incomes));
  const put = useCallback(
    (id: string, income: SavedIncome | null) => {
      const now = store.current.filter((item) => item.id !== id);
      store.keep(income ? [...now, income] : now);
      setIncomes(store.current);
      void client.invalidateQueries({ queryKey: budgetKey });
      void client.invalidateQueries({ queryKey: ['transactions'] });
    },
    [client, store],
  );
  const value = useMemo<IncomeStore>(
    () => ({ incomes, put, familyPlanned: family }),
    [incomes, put, family],
  );
  const [state] = useState(() => ({
    routes: routes(store, family),
    router: createMemoryRouter(
      [
        {
          element: <AppLayout user={{ name: 'Olena', email: 'olena@example.com' }} />,
          children: sectionRoutes.map((route) =>
            route.path === 'budget' ? { ...route, element: <BudgetPage /> } : route,
          ),
        },
      ],
      { initialEntries: [start] },
    ),
  }));
  return (
    <VariantContext.Provider value={variant}>
      <IncomeContext.Provider value={value}>
        <MockFetch routes={state.routes}>
          <QueryClientProvider client={client}>
            <RouterProvider router={state.router} />
          </QueryClientProvider>
        </MockFetch>
      </IncomeContext.Provider>
    </VariantContext.Provider>
  );
}

const meta = {
  title: 'Prototypes/I-049 Income adds to budget',
  component: Prototype,
  parameters: { layout: 'fullscreen' },
  args: { variant: 1, family: false, start: '/budget' },
  argTypes: {
    variant: { control: false },
    family: { control: 'boolean', name: "In a family, the family's month planned too" },
    start: { control: 'inline-radio', options: ['/budget', '/transactions'] },
  },
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('month-left')).toBeInTheDocument();
  },
} satisfies Meta<typeof Prototype>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Right under the amount, where an expense says what's left: a check box, and once on "December's budget 50 000 ₴ →
 * 52 000 ₴". The slip says the sum in the description's words under its figures.
 */
export const Variant1: Story = { name: 'Variant 1: Under the amount', args: { variant: 1 } };

/**
 * The form's last line, the decision taken just before Save: "Add 2 000 ₴ to December's budget", what it makes and that
 * it follows the income. The slip's income line says what of the budget came from income.
 */
export const Variant2: Story = { name: 'Variant 2: The last line', args: { variant: 2 } };

/**
 * A pill by the categories, and the budget's sum as a small receipt in the form. On the slip the budget's figure opens
 * how it is made, each income added a row that opens its form.
 */
export const Variant3: Story = { name: 'Variant 3: The budget as a receipt', args: { variant: 3 } };

/**
 * The final prototype (owner, 2026-12-13): variant 1's form, variant 3's slip with its sum simpler. "Left of 52 000 ₴"
 * has the budget's figure underlined with dots; a hint shows how it is made (planned, each income added, the budget), on
 * hover with the "?" pointer, on keyboard focus and on a tap.
 */
export const Final: Story = { name: 'Final prototype', args: { variant: 'final' } };

/**
 * The final prototype with another slip (owner, 2026-12-13: "What if we make Planned as a big number, and also Income?"):
 * four big figures, Left, Spent, Planned (the month's budget, its sum as a hint) and Income ("… to come" or "… more than
 * planned" under it); "Left of …" is "Left" and the income line under the bar goes. The form as the final prototype's.
 */
export const FinalBig: Story = {
  name: 'Final prototype: Planned and Income big',
  args: { variant: 'big' },
};
