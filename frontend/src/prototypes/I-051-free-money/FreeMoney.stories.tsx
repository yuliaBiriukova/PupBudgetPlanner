import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { expect, within } from 'storybook/test';
import { sectionRoutes } from '../../app/routes';
import { AppLayout } from '../../app/shell/AppLayout';
import { healthQuery } from '../../app/shell/useServerWake';
import { thisMonth } from '../../features/budget/budget';
import { monthWithLongLists, plannedMonth } from '../../features/budget/budgetTestData';
import { familyOf, familyViewsRoutes } from '../../features/family/familyViewsFakeApi';
import { JARS } from '../../features/jars/jarsTestData';
import { MockFetch } from '../../test/mockFetch';
import type { MockRoutes } from '../../test/mockRoutes';
import { VariantContext, type Variant } from './free';
import { BudgetPage } from './ProtoBudgetPage';

/**
 * I-051 The month's free money, three directions on the real app as Olena: the month's budget less what's planned (groups
 * and jars) and what was spent past the plan. This month (`month: 'free'`): 62 000 ₴, 49 100 ₴ planned in groups, 3 000 ₴
 * for the Car jar, 5 527 ₴ spent past the plan (4 720 ₴ in categories without a budget, 807 ₴ over three categories'
 * budgets): 4 373 ₴ free, where the slip said "9 900 ₴ isn't planned in any group". `month: 'over'`: the same month in
 * 50 000 ₴ without the jar, over the budget by 4 627 ₴. ‹ Earlier months: F-033's month, 2 500 ₴ free, nothing past the
 * plan. The slim bar at the top (scroll down) says "… free" next to "left" in all three.
 */
function awakeQueryClient() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(healthQuery.queryKey, true);
  return queryClient;
}

const car = JARS.find((jar) => jar.id === 'car');

function monthOf(asked: string, over: boolean) {
  const month = thisMonth();
  if (asked === month && over) return monthWithLongLists(asked);
  if (asked === month) {
    const data = monthWithLongLists(asked);
    return {
      ...data,
      total: 62_000,
      saved: { ...data.saved, leftOfBudgets: 62_000 - Number(data.spent) },
      jars: [
        {
          id: 'car',
          name: car?.name ?? 'Car',
          icon: car?.icon ?? 'Car',
          color: car?.color ?? 'Blue',
          currency: 'UAH',
          planned: 3_000,
          setAside: 0,
          isClosed: false,
        },
      ],
    };
  }
  return plannedMonth(asked);
}

function routes(over: boolean): MockRoutes {
  const month = thisMonth();
  return {
    ...familyViewsRoutes(familyOf('No family')),
    '/api/budget': (_, query) => ({ json: monthOf(query.get('month') ?? month, over) }),
    'PUT /api/budget/{part}': { status: 204 },
    'PUT /api/budget/{part}/{id}': { status: 204 },
    '/api/jars': { json: JARS },
    '/api/rates': {
      json: { date: month, status: 'Current', rates: [{ currency: 'USD', rate: 41.35 }] },
    },
    '/api/push/key': { json: { publicKey: null } },
  };
}

function Prototype({ variant, month }: { variant: Variant; month: 'free' | 'over' }) {
  const [client] = useState(awakeQueryClient);
  const [state] = useState(() => ({
    routes: routes(month === 'over'),
    router: createMemoryRouter(
      [
        {
          element: <AppLayout user={{ name: 'Olena', email: 'olena@example.com' }} />,
          children: sectionRoutes.map((route) =>
            route.path === 'budget' ? { ...route, element: <BudgetPage /> } : route,
          ),
        },
      ],
      { initialEntries: ['/budget'] },
    ),
  }));
  return (
    <VariantContext.Provider value={variant}>
      <MockFetch routes={state.routes}>
        <QueryClientProvider client={client}>
          <RouterProvider router={state.router} />
        </QueryClientProvider>
      </MockFetch>
    </VariantContext.Provider>
  );
}

const meta = {
  title: 'Prototypes/I-051 Free money',
  component: Prototype,
  parameters: { layout: 'fullscreen' },
  args: { variant: 1, month: 'free' },
  argTypes: {
    variant: { control: false },
    month: { control: 'inline-radio', options: ['free', 'over'] },
  },
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('month-free')).toBeInTheDocument();
  },
} satisfies Meta<typeof Prototype>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A line that does the sum, under the slip's bar where "… isn't planned in any group" was. */
export const Variant1: Story = {
  name: 'Variant 1: A line that does the sum',
  args: { variant: 1 },
};

/** The slip ends like a receipt: the sum in rows below a torn line, Free at the bottom; folded on a phone. */
export const Variant2: Story = { name: 'Variant 2: The slip as a receipt', args: { variant: 2 } };

/** The slip's bar shows where the budget went: spent in the plan, past it, planned and not spent yet, and free. */
export const Variant3: Story = { name: 'Variant 3: The bar shows it', args: { variant: 3 } };

/**
 * The owner's pick (2026-12-13): variant 3's bar and key, the striped part called "Spent beyond the plan", and no "X days
 * to go" on the slip.
 */
export const Final: Story = { name: 'Final prototype', args: { variant: 'final' } };
