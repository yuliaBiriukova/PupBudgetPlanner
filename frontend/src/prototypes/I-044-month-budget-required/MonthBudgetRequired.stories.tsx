import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { expect, within } from 'storybook/test';
import { sectionRoutes } from '../../app/routes';
import { AppLayout } from '../../app/shell/AppLayout';
import { healthQuery } from '../../app/shell/useServerWake';
import { WHO_KEY } from '../../features/family/WhoseProvider';
import { MockFetch } from '../../test/mockFetch';
import { BudgetPage } from './BudgetPage';
import { LAST_TOTAL, monthBudgetRoutes } from './monthBudgetData';
import { FINAL, PrototypeContext, type Variant } from './variant';

/**
 * I-044 The month's budget is required, three directions on the real app as Olena: this month isn't planned yet, last
 * month is (its budget 50 000 ₴, 52 000 ₴ came in). Start from last month copies its budget; Start empty asks for it.
 * On the planned month the slip shows the income against the budget, and Change budget has no Remove. ‹ to last month
 * shows the income above the budget.
 */
function awakeQueryClient() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(healthQuery.queryKey, true);
  return queryClient;
}

function Prototype({ variant, income }: { variant: Variant; income: number }) {
  const [client] = useState(awakeQueryClient);
  const [state] = useState(() => ({
    routes: monthBudgetRoutes(income),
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
    <PrototypeContext.Provider value={{ variant, lastTotal: LAST_TOTAL }}>
      <MockFetch routes={state.routes}>
        <QueryClientProvider client={client}>
          <RouterProvider router={state.router} />
        </QueryClientProvider>
      </MockFetch>
    </PrototypeContext.Provider>
  );
}

const meta = {
  title: 'Prototypes/I-044 Month’s budget required',
  component: Prototype,
  parameters: { layout: 'fullscreen' },
  args: { variant: 1, income: 32_000 },
  argTypes: {
    variant: { control: false },
    income: {
      control: { type: 'number', step: 1_000 },
      description: 'This month’s income so far, ₴ (above the budget: the "more than planned" line)',
    },
  },
  render: (args) => <Prototype key={`${String(args.variant)}-${String(args.income)}`} {...args} />,
  beforeEach: () => {
    localStorage.removeItem('pup.sidebar');
    localStorage.removeItem(WHO_KEY);
  },
} satisfies Meta<typeof Prototype>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * Variant 1 "Asked on the page": Start empty turns the empty state into the question, "How much do you expect to earn
 * in December?", with the field and Start December in place. On the slip a quiet line under the bar: "Income so far:
 * 32 000 of 50 000 ₴".
 */
export const Variant1: Story = {
  name: 'Variant 1: Asked on the page',
  args: { variant: 1 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole('button', { name: 'Start empty' })).toBeVisible();
  },
};

/**
 * Variant 2 "A sheet of its own": Start empty opens "Plan December" (a sheet on the phone) with the budget field, as
 * Change budget's dialog. On the slip the income is a second, thin green bar under the spending's, with the line under
 * it.
 */
export const Variant2: Story = {
  name: 'Variant 2: A sheet of its own',
  args: { variant: 2 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole('button', { name: 'Start empty' })).toBeVisible();
  },
};

/**
 * Variant 3 "Earn first": the page asks what you expect to earn before anything else, big. Start from November keeps
 * last month's budget when nothing is typed, or its groups under the typed one; Start empty needs the figure. The slip
 * leads with "Expect to earn 50 000 ₴" and "In so far 32 000 ₴" over a dashed rule, as the top of a ledger.
 */
export const Variant3: Story = {
  name: 'Variant 3: Earn first',
  args: { variant: 3 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole('textbox', { name: /Month’s budget/ })).toBeVisible();
  },
};

/**
 * Final prototype (owner, 2026-12-11: "V2 sheet + V1 line"): *Start empty* opens *Plan December* (a sheet on the
 * phone) with the budget field; on the slip the quiet line under the bar, "Income so far: 32 000 ₴ of 45 000 ₴", and
 * no second bar. The texts say budget, not total ("… of the budget isn't in any group").
 */
export const Final: Story = {
  name: 'Final prototype',
  args: { variant: FINAL },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole('button', { name: 'Start empty' })).toBeVisible();
  },
};
