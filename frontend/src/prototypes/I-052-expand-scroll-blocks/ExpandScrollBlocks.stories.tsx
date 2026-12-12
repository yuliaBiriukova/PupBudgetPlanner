import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { expect, within } from 'storybook/test';
import { sectionRoutes } from '../../app/routes';
import { AppLayout } from '../../app/shell/AppLayout';
import { healthQuery } from '../../app/shell/useServerWake';
import { thisMonth } from '../../features/budget/budget';
import { monthWithLongLists } from '../../features/budget/budgetTestData';
import { familyOf, familyViewsRoutes } from '../../features/family/familyViewsFakeApi';
import { WHO_KEY } from '../../features/family/WhoseProvider';
import { MockFetch } from '../../test/mockFetch';
import type { MockRoutes } from '../../test/mockRoutes';
import { BudgetPage } from './ProtoBudgetPage';
import { TransactionsPage } from './ProtoTransactionsPage';
import { VariantContext, type Variant } from './variant';

/**
 * I-052 Expand a block that's too small, three directions on the real app as Olena, on the desktop: the Budget page's
 * month with long lists (thirteen rows planned, nine categories spent outside the plan), and Transactions (Sidebar →
 * Transactions) with *Where it went* under the Budget box and the calendar. On the phone and tablet nothing changes.
 */
function awakeQueryClient() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(healthQuery.queryKey, true);
  return queryClient;
}

function routes(): MockRoutes {
  const month = thisMonth();
  return {
    ...familyViewsRoutes(familyOf('No family')),
    '/api/budget': (_, query) => ({ json: monthWithLongLists(query.get('month') ?? month) }),
    'PUT /api/budget/{part}': { status: 204 },
    'PUT /api/budget/{part}/{id}': { status: 204 },
    '/api/jars': { json: [] },
    '/api/rates': {
      json: { date: month, status: 'Current', rates: [{ currency: 'USD', rate: 41.35 }] },
    },
    '/api/push/key': { json: { publicKey: null } },
  };
}

function Prototype({ variant, page }: { variant: Variant; page: 'budget' | 'transactions' }) {
  const [client] = useState(awakeQueryClient);
  const [state] = useState(() => ({
    routes: routes(),
    router: createMemoryRouter(
      [
        {
          element: <AppLayout user={{ name: 'Olena', email: 'olena@example.com' }} />,
          children: sectionRoutes.map((route) =>
            route.path === 'budget'
              ? { ...route, element: <BudgetPage /> }
              : route.path === 'transactions'
                ? { ...route, element: <TransactionsPage /> }
                : route,
          ),
        },
      ],
      { initialEntries: [`/${page}`] },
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
  title: 'Prototypes/I-052 Expand scroll blocks',
  component: Prototype,
  parameters: { layout: 'fullscreen' },
  args: { variant: 1, page: 'budget' },
  argTypes: {
    variant: { control: false },
    page: {
      control: { type: 'inline-radio' },
      options: ['budget', 'transactions'],
      description: 'The page it opens on (the sidebar goes to the other)',
    },
  },
  render: (args) => <Prototype key={`${String(args.variant)}-${args.page}`} {...args} />,
  beforeEach: () => {
    localStorage.removeItem('pup.sidebar');
    localStorage.removeItem(WHO_KEY);
  },
} satisfies Meta<typeof Prototype>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * Variant 1 "Open it where it is": the corner arrows at the end of a list's title, shown only while it hides rows. The
 * list takes the column; the other list folds to its title (its arrows swap them); on Transactions the Budget box and
 * the calendar are put away. The arrows again put it back.
 */
export const Variant1: Story = {
  name: 'Variant 1: Open it where it is',
  args: { variant: 1 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole('heading', { name: 'Spent outside the plan' }),
    ).toBeVisible();
  },
};

/**
 * Variant 2 "The whole list in a sheet": a quiet "See all 13" at the end of the title, shown only while it hides rows,
 * opens the whole list in a dialog over the page; a row there does what it does in the column. The column itself
 * doesn't change.
 */
export const Variant2: Story = {
  name: 'Variant 2: The whole list in a sheet',
  args: { variant: 2 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole('heading', { name: 'Spent outside the plan' }),
    ).toBeVisible();
  },
};

/**
 * Variant 3 "Drag the line": a line with a grip between the two lists (on Transactions over *Where it went*): dragging
 * it shares the column otherwise, ↑ ↓ move it a row when it's in focus, a double click puts it back. On Transactions,
 * dragged up, the Budget box and the calendar scroll above it.
 */
export const Variant3: Story = {
  name: 'Variant 3: Drag the line',
  args: { variant: 3 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole('separator', { name: 'Share the room between the two lists' }),
    ).toBeVisible();
  },
};

/**
 * Final prototype (owner's comment on variant 1: opening a list mustn't make the other smaller). The corner arrows, shown
 * only while a list hides rows, open it where it is: it grows to all its rows and the other list keeps the size it had
 * (its own arrows open it instead); on Transactions the Budget box and the calendar stay as they are. While a list is
 * open the column is longer than the window, so it stops sticking and scrolls with the page; the list's title stays
 * where it was under the pointer. The arrows again put it back to half.
 */
export const Final: Story = {
  name: 'Final: Open it where it is',
  args: { variant: 'final' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole('heading', { name: 'Spent outside the plan' }),
    ).toBeVisible();
  },
};
