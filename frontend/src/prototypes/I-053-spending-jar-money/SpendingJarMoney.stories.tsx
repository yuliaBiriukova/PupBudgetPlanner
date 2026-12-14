import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { expect, within } from 'storybook/test';
import { sectionRoutes } from '../../app/routes';
import { healthQuery } from '../../app/shell/useServerWake';
import { accountsQuery } from '../../features/accounts/accountsApi';
import { thisMonth } from '../../features/budget/budget';
import { budgetKey } from '../../features/budget/budgetApi';
import { notPlannedMonth, plannedMonth } from '../../features/budget/budgetTestData';
import { DEFAULT_CATEGORIES } from '../../features/categories/categoriesTestData';
import { OLENA_ID } from '../../features/family/familyTestData';
import { familyOf, familyViewsRoutes } from '../../features/family/familyViewsFakeApi';
import { jarsKey } from '../../features/jars/jarsApi';
import { JARS, OVERVIEW_WITH_JARS, TOTAL_WITH_JARS } from '../../features/jars/jarsTestData';
import { today } from '../../features/transactions/days';
import type { Transaction } from '../../features/transactions/transactionsApi';
import {
  fakePage,
  fakeSummary,
  RATES_TO_UAH,
} from '../../features/transactions/transactionsFakeApi';
import { categoryId, latestTransactions } from '../../features/transactions/transactionsTestData';
import { MockFetch } from '../../test/mockFetch';
import type { MockRoutes } from '../../test/mockRoutes';
import { AppLayout } from './ProtoAppLayout';
import { BudgetPage } from './ProtoBudgetPage';
import { JarsPage } from './ProtoJarsPage';
import { TransactionsPage } from './ProtoTransactionsPage';
import {
  addedIn,
  GROUP_OF,
  NAME_OF,
  SpendContext,
  sumOf,
  VariantContext,
  type SavedExpense,
  type SpendStore,
  type TakenOut,
  type Variant,
} from './spend';

/**
 * I-053 Spending jar money, three directions on the real app as Olena. Her December is planned at 85 000 ₴ with four
 * jars. On the 3rd she took the 12 000 ₴ of *Summer in the Carpathians* out to the Privat card, added to December's
 * budget (now 97 000 ₴), and paid the hotel in Yaremche, 8 000 ₴ in Vacation: the month counts it. The same day she
 * took the 32 000 ₴ of *New laptop* out and bought a MacBook Air for 34 000 ₴, left out of the budget. To try them: on
 * the Jars page *Car* has money to take out; any new expense (the sidebar's *Add*, the phone's +) can be left out.
 */
function awakeQueryClient() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(healthQuery.queryKey, true);
  return queryClient;
}

/** A day of this month, or today early in a month. */
const dayOf = (day: string) => {
  const date = `${thisMonth()}-${day}`;
  return date <= today() ? date : today();
};

function firstTakeOuts(): TakenOut[] {
  return [
    {
      id: 'carpathians-out',
      jarId: 'carpathians',
      jarName: 'Summer in the Carpathians',
      accountId: 'privat',
      accountName: 'Privat card',
      date: dayOf('03'),
      amount: 12_000,
      toBudget: true,
    },
    {
      id: 'laptop-out',
      jarId: 'laptop',
      jarName: 'New laptop',
      accountId: 'mono',
      accountName: 'Mono black',
      date: dayOf('03'),
      amount: 32_000,
      toBudget: false,
    },
  ];
}

function firstExpenses(): SavedExpense[] {
  return [
    {
      transaction: {
        id: 'hotel',
        ownerId: OLENA_ID,
        type: 'Expense',
        date: dayOf('04'),
        accountId: 'privat',
        accountName: 'Privat card',
        currency: 'UAH',
        categoryId: categoryId('Vacation'),
        categoryName: 'Vacation',
        amount: 8_000,
        note: 'Hotel in Yaremche',
      },
      notCounted: false,
    },
    {
      transaction: {
        id: 'macbook',
        ownerId: OLENA_ID,
        type: 'Expense',
        date: dayOf('03'),
        accountId: 'mono',
        accountName: 'Mono black',
        currency: 'UAH',
        categoryId: categoryId('Electronics'),
        categoryName: 'Electronics',
        amount: 34_000,
        note: 'MacBook Air',
      },
      notCounted: true,
    },
  ];
}

/** What the fake API reads: the take-outs and expenses saved now. */
class Saved {
  takeOuts: TakenOut[];
  expenses: SavedExpense[];
  constructor(takeOuts: TakenOut[], expenses: SavedExpense[]) {
    this.takeOuts = takeOuts;
    this.expenses = expenses;
  }
  keepTakeOuts(takeOuts: TakenOut[]) {
    this.takeOuts = takeOuts;
  }
  keepExpenses(expenses: SavedExpense[]) {
    this.expenses = expenses;
  }
}

const inUah = (amount: number, currency: string) =>
  Math.round(amount * (RATES_TO_UAH[currency] ?? 1));

/**
 * The Budget page's month (85 000 ₴, four jars) with what the prototype saved: the take-outs added raise the budget and
 * don't count as taken out of the month's jar money (rule 8's "Put in less Take out"); the other take-outs do; the
 * expenses count in their group and category unless left out.
 */
function monthWith(month: string, store: Saved) {
  const data = plannedMonth(month);
  const mine = store.takeOuts.filter((item) => item.date.startsWith(month));
  const plainOut = (jarId: string) =>
    sumOf(mine.filter((item) => item.jarId === jarId && !item.toBudget));
  const jar = (id: string, planned: number, setAside: number) => {
    const item = JARS.find((j) => j.id === id);
    return {
      id,
      name: item?.name ?? id,
      icon: item?.icon ?? 'Car',
      color: item?.color ?? 'Blue',
      currency: item?.currency ?? 'UAH',
      planned,
      // Put in less taken out this month, never below zero (I-043)
      setAside: Math.max(0, setAside - plainOut(id)),
      isClosed: false,
    };
  };
  // Every category of a group, under the ids the form uses, as the API lists them (the quick-add line finds its own)
  const groups = data.groups.map((group) => {
    const defaults =
      DEFAULT_CATEGORIES.groups.find((g) => g.name === group.name && g.kind === 'Expense')
        ?.categories ?? [];
    const idOf = (name: string) => defaults.find((c) => c.name === name)?.id;
    return {
      ...group,
      categories: [
        ...group.categories.map((c) => ({ ...c, id: idOf(c.name) ?? c.id })),
        ...defaults
          .filter((category) => !group.categories.some((c) => c.name === category.name))
          .map((category) => ({ id: category.id, name: category.name, budget: null, spent: 0 })),
      ],
    };
  });
  const expenses = store.expenses.filter(
    (item) => item.transaction.type === 'Expense' && item.transaction.date.startsWith(month),
  );
  let counted = 0;
  let spentAll = 0;
  for (const item of expenses) {
    const { transaction } = item;
    const whole = inUah(transaction.amount, transaction.currency);
    spentAll += whole;
    if (item.notCounted) continue;
    counted += whole;
    const group = groups.find((g) => g.name === GROUP_OF.get(transaction.categoryId ?? ''));
    if (!group) continue;
    group.spent = Number(group.spent) + whole;
    const category = group.categories.find((c) => c.id === transaction.categoryId);
    if (category) category.spent = Number(category.spent) + whole;
  }
  const total = 85_000 + sumOf(addedIn(store.takeOuts, month));
  const spent = Number(data.spent) + counted;
  return {
    ...data,
    total,
    spent,
    groups,
    saved: {
      leftOfBudgets: total - spent,
      net: Number(data.income) - Number(data.spent) - spentAll,
      intoJars: 13_654,
    },
    jars: [
      jar('car', 15_000, 0),
      jar('carpathians', 5_000, 0),
      jar('laptop', 12_000, 12_000),
      jar('cushion', 100, 40),
    ],
  };
}

/** The jars less what was taken out, each take-out a line of its history (with its month when added to the budget). */
function jarsWith(takeOuts: TakenOut[]) {
  return JARS.map((jar) => {
    const out = takeOuts.filter((item) => item.jarId === jar.id);
    if (out.length === 0) return jar;
    return {
      ...jar,
      saved: Number(jar.saved) - sumOf(out),
      places: jar.places
        .map((place) => {
          const took = sumOf(out.filter((item) => item.accountId === place.accountId));
          return {
            ...place,
            amount: Number(place.amount) - took,
            accountAmount: Number(place.accountAmount) - took,
          };
        })
        .filter((place) => place.amount > 0),
      history: [
        ...out.map((item) => ({
          id: `out-${item.id}`,
          date: item.date,
          kind: 'TakeOut' as const,
          amount: -item.amount,
          accountId: item.accountId,
          accountName: item.accountName,
          accountCurrency: jar.currency,
          accountAmount: -item.amount,
          otherJarId: null,
          otherJarName: null,
          month: item.toBudget ? item.date.slice(0, 7) : null,
          personId: OLENA_ID,
        })),
        ...jar.history,
      ].sort((a, b) => b.date.localeCompare(a.date)),
    };
  });
}

/** The latest transactions and the ones saved in the prototype. */
function transactionsOf(expenses: SavedExpense[]): Transaction[] {
  const ids = new Set(expenses.map((item) => item.transaction.id));
  return [
    ...latestTransactions().filter((item) => !ids.has(item.id)),
    ...expenses.map((item) => item.transaction),
  ].sort((a, b) => b.date.localeCompare(a.date));
}

function routes(store: Saved): MockRoutes {
  const month = thisMonth();
  let next = 0;
  const accounts = () => {
    const jars = jarsWith(store.takeOuts);
    const inJars = (accountId: string) =>
      jars.reduce(
        (sum, jar) =>
          sum +
          jar.places
            .filter((place) => place.accountId === accountId)
            .reduce((all, place) => all + Number(place.accountAmount), 0),
        0,
      );
    return {
      ...OVERVIEW_WITH_JARS,
      accounts: OVERVIEW_WITH_JARS.accounts.map((account) => ({
        ...account,
        inJars: inJars(account.id),
      })),
    };
  };
  const saved = (body: unknown, id?: string) => {
    const item = body as Omit<Transaction, 'id' | 'ownerId' | 'accountName' | 'currency'>;
    const account = OVERVIEW_WITH_JARS.accounts.find((a) => a.id === item.accountId);
    next += 1;
    return {
      json: {
        transaction: {
          ...item,
          id: id ?? `new-${String(next)}`,
          ownerId: OLENA_ID,
          accountName: account?.name ?? 'Privat card',
          currency: account?.currency ?? 'UAH',
          categoryName: NAME_OF.get(item.categoryId ?? '') ?? null,
        },
        balances: [],
      },
    };
  };
  return {
    ...familyViewsRoutes(familyOf('No family')),
    '/api/budget': (_, query) => {
      const asked = query.get('month') ?? month;
      if (asked > month) return { json: notPlannedMonth(asked, month) };
      return { json: monthWith(asked, store) };
    },
    'PUT /api/budget/{part}': { status: 204 },
    'PUT /api/budget/{part}/{id}': { status: 204 },
    '/api/jars': () => ({ json: jarsWith(store.takeOuts) }),
    'POST /api/jars/{id}/moves': (_, __, params) => ({
      json: jarsWith(store.takeOuts).find((jar) => jar.id === params.id) ?? JARS[0],
    }),
    '/api/accounts': () => ({ json: accounts() }),
    '/api/accounts/total': () => ({
      json: {
        ...TOTAL_WITH_JARS,
        inJars: (TOTAL_WITH_JARS.inJars ?? 0) - sumOf(store.takeOuts),
      },
    }),
    '/api/rates': {
      json: { date: month, status: 'Current', rates: [{ currency: 'USD', rate: 45.53 }] },
    },
    '/api/push/key': { json: { publicKey: null } },
    '/api/transactions': (_, query) => ({ json: fakePage(transactionsOf(store.expenses), query) }),
    '/api/transactions/summary': (_, query) => ({
      json: fakeSummary(transactionsOf(store.expenses), query),
    }),
    'POST /api/transactions': (body) => saved(body),
    'PUT /api/transactions/{id}': (body, _, params) => saved(body, params.id),
    'DELETE /api/transactions/{id}': { json: { balances: [] } },
  };
}

function Prototype({ variant, start }: { variant: Variant; start: string }) {
  const [client] = useState(awakeQueryClient);
  // The fake API reads what is saved now; the pages read it through the context
  const [store] = useState(() => new Saved(firstTakeOuts(), firstExpenses()));
  const [takeOuts, setTakeOuts] = useState(store.takeOuts);
  const [expenses, setExpenses] = useState(store.expenses);
  const refresh = useCallback(() => {
    void client.invalidateQueries({ queryKey: budgetKey });
    void client.invalidateQueries({ queryKey: jarsKey });
    void client.invalidateQueries({ queryKey: accountsQuery.queryKey });
    void client.invalidateQueries({ queryKey: ['transactions'] });
  }, [client]);
  const takeOut = useCallback(
    (item: Omit<TakenOut, 'id'>) => {
      store.keepTakeOuts([...store.takeOuts, { ...item, id: `out-${String(Date.now())}` }]);
      setTakeOuts(store.takeOuts);
      refresh();
    },
    [store, refresh],
  );
  const putExpense = useCallback(
    (id: string, expense: SavedExpense | null) => {
      const now = store.expenses.filter((item) => item.transaction.id !== id);
      store.keepExpenses(expense ? [...now, expense] : now);
      setExpenses(store.expenses);
      refresh();
    },
    [store, refresh],
  );
  const value = useMemo<SpendStore>(
    () => ({ takeOuts, expenses, takeOut, putExpense }),
    [takeOuts, expenses, takeOut, putExpense],
  );
  const [state] = useState(() => ({
    routes: routes(store),
    router: createMemoryRouter(
      [
        {
          element: <AppLayout user={{ name: 'Olena', email: 'olena@example.com' }} />,
          children: sectionRoutes.map((route) =>
            route.path === 'budget'
              ? { ...route, element: <BudgetPage /> }
              : route.path === 'jars'
                ? { ...route, element: <JarsPage /> }
                : route.path === 'transactions'
                  ? { ...route, element: <TransactionsPage /> }
                  : route,
          ),
        },
      ],
      { initialEntries: [start] },
    ),
  }));
  return (
    <VariantContext.Provider value={variant}>
      <SpendContext.Provider value={value}>
        <MockFetch routes={state.routes}>
          <QueryClientProvider client={client}>
            <RouterProvider router={state.router} />
          </QueryClientProvider>
        </MockFetch>
      </SpendContext.Provider>
    </VariantContext.Provider>
  );
}

const meta = {
  title: 'Prototypes/I-053 Spending jar money',
  component: Prototype,
  parameters: { layout: 'fullscreen' },
  args: { variant: 1, start: '/budget' },
  argTypes: {
    variant: { control: false },
    start: { control: 'inline-radio', options: ['/budget', '/transactions', '/jars'] },
  },
  play: async ({ canvasElement, args }) => {
    if (args.start === '/budget')
      await expect(await within(canvasElement).findByTestId('month-left')).toBeInTheDocument();
  },
} satisfies Meta<typeof Prototype>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Two check boxes, as I-049's income box. *Take out*: "Add to December's budget (85 000 ₴ → 117 000 ₴)" under the
 * account. The expense form: "Don't count in December's budget" under the budget's line, which it takes away. The slip
 * says "34 000 ₴ not counted" beside *Spent*, with a hint listing them.
 */
export const Variant1: Story = { name: 'Variant 1: Two check boxes', args: { variant: 1 } };

/**
 * Said as a choice, with the app's pill switch. *Take out*: "The money becomes: Free money / December's budget", what
 * it does under it. The expense form ends with "In December's budget: Counted / Not counted". *Spent outside the plan*
 * ends with the expenses not counted, each opening its form.
 */
export const Variant2: Story = { name: 'Variant 2: A choice to make', args: { variant: 2 } };

/**
 * Where it's needed, nothing more. The jar's window has a kind of its own, *To spend*, next to *Take out*: it adds the
 * money to the month's budget. The expense form's budget line has a quiet *Don't count it*, the line then says "Not
 * counted in December's budget" with *Count it*. The slip has a line under the income, "34 000 ₴ not counted in the
 * budget: MacBook Air".
 */
export const Variant3: Story = { name: 'Variant 3: Where it is needed', args: { variant: 3 } };

/**
 * Variant 1, chosen 2026-12-14, with the boxes saying nothing more when ticked: *Take out*'s "Add to December's
 * budget (97 000 ₴ → 102 000 ₴)" and the expense form's "Don't count in December's budget" are the box and its label
 * only. The slip's "34 000 ₴ not counted" beside *Spent*, the budget's hint, the jar's history line and the
 * Transactions row's mark stay as in variant 1.
 */
export const Final: Story = { name: 'Final prototype', args: { variant: 'final' } };
