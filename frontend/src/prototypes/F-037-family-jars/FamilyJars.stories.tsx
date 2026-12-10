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
import { familyJarsRoutes } from './familyJarsData';
import { FamilyJarsPage } from './FamilyJarsPage';
import { VariantContext, type Variant } from './variant';

/**
 * F-037 Family jars, three directions on the real app as Olena (in a family with Andriy): the Jars page with two
 * family jars (the Apartment, hers shared with the family; Italy, which Andriy started) next to her own. A family jar
 * opens its window (each one's part, where the money lies, the history with who did what); Put in, New jar (Mine / The
 * family's) and a jar's pencil (Share with family) work as in the app.
 */
function awakeQueryClient() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(healthQuery.queryKey, true);
  return queryClient;
}

function Prototype({ variant }: { variant: Variant }) {
  const [client] = useState(awakeQueryClient);
  const [state] = useState(() => ({
    routes: familyJarsRoutes(),
    router: createMemoryRouter(
      [
        {
          element: <AppLayout user={{ name: 'Olena', email: 'olena@example.com' }} />,
          children: sectionRoutes.map((route) =>
            route.path === 'jars' ? { ...route, element: <FamilyJarsPage /> } : route,
          ),
        },
      ],
      { initialEntries: ['/jars'] },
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
  title: 'Prototypes/F-037 Family jars',
  component: Prototype,
  parameters: { layout: 'fullscreen' },
  args: { variant: 1 },
  render: (args) => <Prototype key={args.variant} {...args} />,
  beforeEach: () => {
    localStorage.removeItem('pup.sidebar');
    localStorage.removeItem(WHO_KEY);
  },
} satisfies Meta<typeof Prototype>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * Variant 1 "Layers in the glass": one shelf, the family's jars first; a family jar's glass is filled in layers, your
 * part at the bottom and Andriy's over it, with "With Andriy" under it. Its window: saved together, a bar split by who,
 * "Who put in what", where it lies and the history with each one's initial.
 */
export const Variant1: Story = {
  name: 'Variant 1: Layers in the glass',
  args: { variant: 1 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole('button', { name: /^Apartment.*the family’s jar/ }),
    ).toBeVisible();
  },
};

/**
 * Variant 2 "Two shelves": "The family's" first, each jar with each one's part under it, then "Only yours" after a
 * dashed rule (as F-035's categories); the summary adds what is in the family's jars together. The window shows one
 * person's money and history at a time (Everyone / You / Andriy).
 */
export const Variant2: Story = {
  name: 'Variant 2: Two shelves',
  args: { variant: 2 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole('heading', { name: 'Only yours' })).toBeVisible();
  },
};

/**
 * Variant 3 "Your part, the family's in the lens": on Me a family jar is your part (filled) of everyone's (the dashed
 * line), so the shelf and the summary are your money; Whose money → Family shows only the family's jars, whole, with
 * each one's part. The window opens with your part.
 */
export const Variant3: Story = {
  name: 'Variant 3: Your part, the family’s in the lens',
  args: { variant: 3 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findAllByText(/Yours of/)).not.toHaveLength(0);
  },
};

/**
 * The final prototype: variant 1 as it is (owner's pick, 2026-12-10). One shelf, the family's jars first, a family
 * jar's glass in layers (yours at the bottom, Andriy's over it) with "With Andriy"; its window with "Who put in what",
 * where the money lies (a Hidden account unnamed), the history with who, and Take out only for your own part; New jar
 * with Mine / The family's; Share with family in a jar's form.
 */
export const Final: Story = {
  name: 'Final prototype',
  args: { variant: 1 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole('button', { name: /^Apartment.*the family’s jar/ }),
    ).toBeVisible();
  },
};
