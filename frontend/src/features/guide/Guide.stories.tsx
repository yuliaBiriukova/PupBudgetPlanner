import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { expect, screen, userEvent, within } from 'storybook/test';
import { routes } from '../../app/routes';
import { MockFetch } from '../../test/mockFetch';
import { Guide } from './Guide';
import { guideFakeApi } from './guideFakeApi';

interface GuideScreenProps {
  /** One more page, on what the family sees. */
  inFamily?: boolean;
  /** People in the menu under the name. */
  isAdmin?: boolean;
  /** The page of the guide to open, from 1. */
  page?: number;
}

/** The guide over the app of someone who has just signed up, as they meet it (F-041). */
function GuideScreen({ inFamily, isAdmin }: GuideScreenProps) {
  const [router] = useState(() =>
    createMemoryRouter(routes, { initialEntries: ['/transactions'] }),
  );
  const [client] = useState(() => new QueryClient());
  const [api] = useState(() => guideFakeApi({ inFamily, isAdmin }));

  return (
    <MockFetch routes={api}>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </MockFetch>
  );
}

const desktop = { viewport: { value: 'desktop', isRotated: false } };

const meta = {
  title: 'Guide/Guide',
  component: GuideScreen,
  subcomponents: { Guide },
  parameters: { layout: 'fullscreen' },
  args: { page: 1 },
  beforeEach: () => {
    localStorage.removeItem('pup.sidebar');
  },
  play: async ({ args }) => {
    const guide = await screen.findByRole('dialog', { name: 'First, add an account' });
    for (let page = 1; page < (args.page ?? 1); page++)
      await userEvent.click(within(guide).getByRole('button', { name: 'Next' }));
    await expect(
      within(guide).getByText(`${String(args.page)} of ${args.inFamily ? '5' : '4'}`),
    ).toBeVisible();
  },
} satisfies Meta<typeof GuideScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

export const PhoneAccounts: Story = {};

export const PhoneTransactions: Story = { args: { page: 2 } };

export const PhoneBudget: Story = { args: { page: 3 } };

/** The last page of someone who is in no family: its button opens the first account's form. */
export const PhoneReports: Story = { args: { page: 4 } };

export const PhoneFamily: Story = { args: { page: 5, inFamily: true } };

export const PhoneTransactionsDark: Story = {
  args: { page: 2 },
  globals: { colorScheme: 'dark' },
};

export const DesktopAccounts: Story = { globals: desktop };

/** The row of Add transaction is lit with the menu's row. */
export const DesktopTransactions: Story = { globals: desktop, args: { page: 2 } };

export const DesktopBudget: Story = { globals: desktop, args: { page: 3 } };

export const DesktopReports: Story = { globals: desktop, args: { page: 4 } };

/** The menu under the name is drawn open, Family lit. */
export const DesktopFamily: Story = { globals: desktop, args: { page: 5, inFamily: true } };

export const DesktopFamilyDark: Story = {
  globals: { ...desktop, colorScheme: 'dark' },
  args: { page: 5, inFamily: true, isAdmin: true },
};

/** In the rail the menu opens beside it, and the example makes room for it. */
export const DesktopFamilyCollapsed: Story = {
  globals: desktop,
  args: { page: 5, inFamily: true },
  beforeEach: () => {
    localStorage.setItem('pup.sidebar', JSON.stringify({ width: 248, collapsed: true }));
  },
};

/** The last button ends the guide and opens the form for the first account. */
export const EndsAtTheFirstAccount: Story = {
  args: { page: 4 },
  play: async () => {
    for (let page = 1; page < 4; page++)
      await userEvent.click(await screen.findByRole('button', { name: 'Next' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add your first account' }));
    await expect(await screen.findByRole('dialog', { name: 'New account' })).toBeVisible();
  },
};
