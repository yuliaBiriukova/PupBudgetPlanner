import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { expect, within } from 'storybook/test';
import { sectionRoutes } from '../../app/routes';
import { healthQuery } from '../../app/shell/useServerWake';
import { FAMILY } from '../../features/family/whose';
import { WHO_KEY } from '../../features/family/WhoseProvider';
import { MockFetch } from '../../test/mockFetch';
import { AppLayout } from './AppLayout';
import { FAMILY_CATEGORY_IDS, familyBudgetRoutes, newEdits, splitsOf } from './familyBudgetData';
import { FamilyBudgetPage } from './FamilyBudgetPage';
import { PrototypeContext, type Variant } from './variant';

/**
 * F-036 Family budget, three directions on the real app as Olena (in a family with Andriy): the Budget page with the
 * family's plan, and the quick-add form's "left" for Groceries, a family category in both plans (Add transaction →
 * Expense → Groceries, then type an amount).
 */
/** A query cache where the API has already answered its health check: no waking-up pill. */
function awakeQueryClient() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(healthQuery.queryKey, true);
  return queryClient;
}

function Prototype({ variant }: { variant: Variant }) {
  const [client] = useState(awakeQueryClient);
  const [state] = useState(() => {
    const edits = newEdits();
    return {
      prototype: { variant, edits, splits: splitsOf(), familyIds: FAMILY_CATEGORY_IDS },
      routes: familyBudgetRoutes(edits),
      router: createMemoryRouter(
        [
          {
            element: <AppLayout user={{ name: 'Olena', email: 'olena@example.com' }} />,
            children: sectionRoutes.map((route) =>
              route.path === 'budget' ? { ...route, element: <FamilyBudgetPage /> } : route,
            ),
          },
        ],
        { initialEntries: ['/budget'] },
      ),
    };
  });
  return (
    <PrototypeContext.Provider value={state.prototype}>
      <MockFetch routes={state.routes}>
        <QueryClientProvider client={client}>
          <RouterProvider router={state.router} />
        </QueryClientProvider>
      </MockFetch>
    </PrototypeContext.Provider>
  );
}

const meta = {
  title: 'Prototypes/F-036 Family budget',
  component: Prototype,
  parameters: { layout: 'fullscreen' },
  args: { variant: 1 },
  render: (args) => <Prototype key={args.variant} {...args} />,
  beforeEach: ({ args }) => {
    localStorage.removeItem('pup.sidebar');
    // Variant 1 opens on the family's money, as the lens would after picking Family
    if (args.variant === 1) localStorage.setItem(WHO_KEY, FAMILY);
    else localStorage.removeItem(WHO_KEY);
  },
} satisfies Meta<typeof Prototype>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * Variant 1 "Follow the lens": Whose money → Family turns the Budget page into the family's plan, with a band saying
 * anyone can change it; each bar is split by who spent it (you, Andriy), and "Who spent it" sums the month. Me is
 * your own plan as today. In the quick-add form Groceries shows two lines, yours and the family's, a bar each.
 */
export const Variant1: Story = {
  name: 'Variant 1: Follow the lens',
  args: { variant: 1 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('The family’s plan.')).toBeVisible();
  },
};

/**
 * Variant 2 "Switch on the page": Mine / The family's at the top of the Budget page, the lens left alone (a plan
 * isn't whose money). A family line in your own plan too says "Your part". The quick-add form: one line with both.
 */
export const Variant2: Story = {
  name: 'Variant 2: Switch on the page',
  args: { variant: 2 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole('radiogroup', { name: 'Whose plan' })).toBeVisible();
  },
};

/**
 * Variant 3 "Two runs on one page": no switch; the family's month first, then "Only yours" after a dashed rule (as
 * F-035's categories). Groceries has your own limit as a thin second bar under the family's. The quick-add form: a
 * small table, yours and the family's, now and after this one.
 */
export const Variant3: Story = {
  name: 'Variant 3: Two runs on one page',
  args: { variant: 3 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole('heading', { name: 'Only yours' })).toBeVisible();
  },
};

/**
 * The final prototype (variant 1, the owner's choice of 2026-12-09): Whose money → Family turns the Budget page into the
 * family's plan, which anyone in the family plans and changes; its bars are split by who spent it, "Who spent it" sums
 * the month, and the quick-add form shows yours and the family's "left" for a category in both plans.
 */
export const Final: Story = {
  name: 'Final prototype',
  args: { variant: 1 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('The family’s plan.')).toBeVisible();
    await expect(await canvas.findByRole('heading', { name: 'Who spent it' })).toBeVisible();
  },
};
