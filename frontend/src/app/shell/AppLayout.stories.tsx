import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { expect, userEvent, within } from 'storybook/test';
import { sectionRoutes } from '../routes';
import { asIphoneSafari, asOffline, withInstallOffer } from '../pwa/storyBrowsers';
import { AppLayout } from './AppLayout';
import type { ShellUser } from './sections';
import { healthQuery } from './useServerWake';

interface ShellStoryProps {
  path: string;
  user?: ShellUser;
}

/** A query cache where the API has already answered its health check. */
function awakeQueryClient() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(healthQuery.queryKey, true);
  return queryClient;
}

/** The shell with the app's pages, at a given address; the API counts as awake, so no request is made. */
function ShellStory({ path, user }: ShellStoryProps) {
  const [router] = useState(() =>
    createMemoryRouter([{ element: <AppLayout user={user} />, children: sectionRoutes }], {
      initialEntries: [path],
    }),
  );
  const [client] = useState(awakeQueryClient);

  return (
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

const yulia: ShellUser = { name: 'Yulia', email: 'yulia@example.com' };
const desktop = { viewport: { value: 'desktop', isRotated: false } };

const meta = {
  title: 'Shell/AppLayout',
  component: ShellStory,
  parameters: { layout: 'fullscreen' },
  args: { path: '/transactions' },
  // Each story starts with the sidebar's default state, not what the previous one left
  beforeEach: () => {
    localStorage.removeItem('pup.sidebar');
  },
} satisfies Meta<typeof ShellStory>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Phone: Story = {};

export const PhoneDark: Story = {
  globals: { colorScheme: 'dark' },
};

export const PhoneSignedIn: Story = {
  args: { user: yulia },
};

export const PhoneMoreOpen: Story = {
  args: { path: '/family', user: yulia },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'More' }));

    const sheet = await within(document.body).findByRole('dialog', { name: 'More' });
    await expect(within(sheet).getByRole('link', { name: 'Family' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  },
};

/** The floating + opened: ⇄ + − above it over the dimmed page, the + turned into × (I-030). */
export const PhoneAddTypesOpen: Story = {
  args: { user: yulia },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Add a transaction' }));

    await expect(canvas.getByRole('button', { name: 'Close' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await expect(canvas.getByRole('button', { name: 'Add expense' })).toBeVisible();
  },
};

/** The + on another page: it floats over every page of the phone (I-030). */
export const PhoneAddOnAccounts: Story = {
  args: { path: '/accounts', user: yulia },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Add a transaction' }));
    await expect(canvas.getByRole('button', { name: 'Add transfer' })).toBeVisible();
  },
};

/** + Income opens the quick-add form on an income. */
export const PhoneAddIncome: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Add a transaction' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Add income' }));

    await expect(
      await within(document.body).findByRole('dialog', { name: 'Add income' }),
    ).toBeInTheDocument();
  },
};

export const Desktop: Story = {
  globals: desktop,
  args: { user: yulia },
};

export const DesktopDark: Story = {
  globals: { ...desktop, colorScheme: 'dark' },
  args: { user: yulia },
};

/** Your name's menu open (I-058): the theme switch, the setup pages and Sign out in a panel over the list. */
export const DesktopNameMenuOpen: Story = {
  globals: desktop,
  args: { user: yulia },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Yulia' }));

    const menu = await within(document.body).findByRole('menu');
    await expect(within(menu).getByRole('menuitem', { name: 'Settings' })).toBeVisible();
  },
};

/** The admin's menu has People, before Settings (F-028, I-058); on a setup page your name is marked. */
export const DesktopNameMenuAdmin: Story = {
  globals: { ...desktop, colorScheme: 'dark' },
  args: { path: '/settings', user: { ...yulia, isAdmin: true } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const name = await canvas.findByRole('button', { name: 'Yulia' });
    await expect(name).toHaveAttribute('aria-current', 'page');
    await userEvent.click(name);

    const menu = await within(document.body).findByRole('menu');
    await expect(within(menu).getByRole('menuitem', { name: 'People' })).toBeVisible();
  },
};

/** In the rail the menu opens to the right of your initial (I-058). */
export const DesktopCollapsedNameMenu: Story = {
  globals: desktop,
  args: { user: yulia },
  beforeEach: () => {
    localStorage.setItem('pup.sidebar', JSON.stringify({ width: 248, collapsed: true }));
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Yulia' }));

    const menu = await within(document.body).findByRole('menu');
    await expect(within(menu).getByRole('menuitem', { name: 'Sign out' })).toBeVisible();
  },
};

export const DesktopSignedOut: Story = {
  globals: desktop,
};

export const DesktopCollapsed: Story = {
  globals: desktop,
  args: { user: yulia },
  beforeEach: () => {
    localStorage.setItem('pup.sidebar', JSON.stringify({ width: 248, collapsed: true }));
  },
};

export const DesktopCollapsesAndExpands: Story = {
  globals: desktop,
  args: { user: yulia },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const handle = await canvas.findByRole('separator', { name: 'Resize sidebar' });

    await userEvent.click(canvas.getByRole('button', { name: 'Collapse sidebar' }));
    await expect(handle).toHaveAttribute('aria-valuetext', 'Collapsed');
    await expect(canvas.getByRole('button', { name: 'Expand sidebar' })).toHaveFocus();

    await userEvent.click(canvas.getByRole('button', { name: 'Expand sidebar' }));
    await expect(handle).toHaveAttribute('aria-valuetext', '248 pixels');
  },
};

/** In a browser that can install the app (F-025): the card once at the top of the page. */
export const PhoneInstallCard: Story = {
  args: { user: yulia },
  beforeEach: asIphoneSafari,
};

/** After Not now on the card: "Install the app" first in More (F-025). */
export const PhoneInstallInMore: Story = {
  args: { user: yulia },
  beforeEach: () => {
    localStorage.setItem('pup.installCard', 'true');
    const restore = asIphoneSafari();
    return () => {
      localStorage.removeItem('pup.installCard');
      restore();
    };
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(await within(canvasElement).findByRole('button', { name: 'More' }));
    const sheet = await within(document.body).findByRole('dialog', { name: 'More' });
    await expect(within(sheet).getByText('Install the app')).toBeVisible();
  },
};

/** No network (F-025): the top pill says so. */
export const PhoneOffline: Story = {
  args: { user: yulia },
  beforeEach: asOffline,
};

/** Chrome or Edge can install the app (F-025): a row over your name's row. */
export const DesktopInstallRow: Story = {
  globals: desktop,
  args: { user: yulia },
  beforeEach: withInstallOffer,
};

export const NotFound: Story = {
  globals: desktop,
  args: { path: '/no-such-page' },
};
