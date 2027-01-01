import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { beforeEach, describe, expect, it } from 'vitest';
import { LOADED, renderApp } from '../../test/render';
import { setScreenWidth } from '../../test/screen';
import { server } from '../../test/server';
import { EMPTY } from '../accounts/accountsTestData';
import { membersFamily } from '../family/familyTestData';
import { NEW_PERSON } from './guideFakeApi';

/** The API for a new person; returns how many times the guide was ended there. */
function newPersonServer({ inFamily = false, failures = 0, isAdmin = false } = {}) {
  const ended = { calls: 0, showGuide: true };
  server.use(
    http.get('/api/auth/me', () =>
      HttpResponse.json({ ...NEW_PERSON, isAdmin, showGuide: ended.showGuide }),
    ),
    http.post('/api/me/guide/end', () => {
      ended.calls++;
      if (ended.calls <= failures) return new HttpResponse(null, { status: 500 });
      ended.showGuide = false;
      return new HttpResponse(null, { status: 204 });
    }),
    http.get('/api/accounts', () => HttpResponse.json(EMPTY)),
    ...(inFamily ? [http.get('/api/family', () => HttpResponse.json(membersFamily()))] : []),
  );
  return ended;
}

const FIRST = 'First, add an account';
const guide = () => screen.findByRole('dialog', { name: FIRST }, LOADED);
const next = async (user: ReturnType<typeof userEvent.setup>, times = 1) => {
  for (let i = 0; i < times; i++) await user.click(screen.getByRole('button', { name: 'Next' }));
};
/** The app can be used: the guide is gone and the page under it is no longer inert. */
const appIsOpen = async (heading = 'Transactions') => {
  await waitFor(() => {
    expect(document.querySelector('main')).toBeInTheDocument();
    expect(document.querySelector('main')?.closest('[inert]')).toBeNull();
  });
  expect(await screen.findByRole('heading', { level: 1, name: heading }, LOADED)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument();
};

describe('the onboarding guide on the phone', () => {
  it('goes through four pages, each with its place in the menu', async () => {
    const user = userEvent.setup();
    newPersonServer();
    renderApp('/transactions');

    expect(await guide()).toHaveFocus();
    const lit = () => screen.getByTestId('guide-tabs').querySelector('[data-active]')?.textContent;
    expect(screen.getByText('1 of 4')).toBeInTheDocument();
    expect(lit()).toBe('Accounts');
    expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument();

    await next(user);
    expect(screen.getByRole('dialog', { name: 'Add your transactions' })).toBeInTheDocument();
    expect(screen.getByText(/^Tap the plus/)).toBeInTheDocument();
    expect(screen.getByText('The plus is on every page')).toBeInTheDocument();
    expect(lit()).toBe('Transactions');

    await next(user);
    expect(screen.getByRole('dialog', { name: 'Plan your budget' })).toBeInTheDocument();
    expect(lit()).toBe('Budget');

    await next(user);
    expect(screen.getByRole('dialog', { name: 'Check your reports' })).toBeInTheDocument();
    expect(screen.getByText('4 of 4')).toBeInTheDocument();
    expect(lit()).toBe('More');
    expect(screen.getByRole('button', { name: 'Add your first account' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
  });

  it('goes back a page, and keeps the focus when Back goes', async () => {
    const user = userEvent.setup();
    newPersonServer();
    renderApp('/transactions');
    await guide();

    await next(user);
    await user.click(screen.getByRole('button', { name: 'Back' }));

    expect(screen.getByRole('dialog', { name: FIRST })).toHaveFocus();
  });

  it('has one more page for someone in a family', async () => {
    const user = userEvent.setup();
    newPersonServer({ inFamily: true });
    renderApp('/transactions');
    await guide();
    expect(screen.getByText('1 of 5')).toBeInTheDocument();

    await next(user, 4);

    expect(
      screen.getByRole('dialog', { name: 'You choose what your family sees' }),
    ).toHaveAccessibleDescription(/tap More, then Family\.$/);
    expect(screen.getByRole('button', { name: 'Add your first account' })).toBeInTheDocument();
  });

  it('ends at the form for the first account, which a reload doesn’t open again', async () => {
    const user = userEvent.setup();
    const ended = newPersonServer();
    const { router } = renderApp('/transactions');
    await guide();
    await next(user, 3);

    await user.click(screen.getByRole('button', { name: 'Add your first account' }));

    expect(await screen.findByRole('dialog', { name: 'New account' }, LOADED)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/accounts');
    expect(router.state.location.state).toBeNull();
    expect(ended.calls).toBe(1);
  });

  it('opens the form also when the person came to Accounts first', async () => {
    const user = userEvent.setup();
    newPersonServer();
    renderApp('/accounts');
    await guide();
    await next(user, 3);

    // The empty page under the guide has a button with the same words
    const last = screen.getByRole('dialog', { name: 'Check your reports' });
    await user.click(within(last).getByRole('button', { name: 'Add your first account' }));

    expect(await screen.findByRole('dialog', { name: 'New account' }, LOADED)).toBeInTheDocument();
  });

  it.each([
    ['Skip', (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByText('Skip'))],
    ['Escape', (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}')],
    [
      'Back on the phone',
      () => {
        act(() => {
          window.history.back();
        });
        return Promise.resolve();
      },
    ],
  ])('%s ends it for good', async (_, end) => {
    const user = userEvent.setup();
    const ended = newPersonServer();
    renderApp('/transactions');
    await guide();

    await end(user);

    await appIsOpen();
    await waitFor(() => {
      expect(ended.showGuide).toBe(false);
    });
    expect(ended.calls).toBe(1);
  });

  it('closes at once and tells the server again when the first try fails', async () => {
    const user = userEvent.setup();
    const ended = newPersonServer({ failures: 1 });
    renderApp('/transactions');
    await guide();

    await user.click(screen.getByRole('button', { name: 'Skip' }));

    await appIsOpen();
    await waitFor(
      () => {
        expect(ended.showGuide).toBe(false);
      },
      { timeout: 4000 },
    );
    expect(ended.calls).toBe(2);
  });

  it('doesn’t open for someone who ended it', async () => {
    newPersonServer().showGuide = false;
    renderApp('/transactions');

    await appIsOpen();
  });
});

describe('the onboarding guide on the desktop', () => {
  beforeEach(() => {
    setScreenWidth(1440);
  });

  it('says where things are in the sidebar, which stays in sight', async () => {
    const user = userEvent.setup();
    newPersonServer({ inFamily: true, isAdmin: true });
    renderApp('/transactions');
    await guide();
    expect(screen.queryByTestId('guide-tabs')).not.toBeInTheDocument();
    expect(document.querySelector('aside')?.closest('[inert]')).not.toBeNull();

    await next(user);
    expect(screen.getByText(/^Select Add transaction/)).toBeInTheDocument();
    expect(screen.queryByText('The plus is on every page')).not.toBeInTheDocument();
    expect(screen.queryByTestId('guide-name-menu')).not.toBeInTheDocument();

    await next(user, 3);
    expect(
      screen.getByRole('dialog', { name: 'You choose what your family sees' }),
    ).toHaveAccessibleDescription(/select your name, then Family\.$/);
    const menu = screen.getByTestId('guide-name-menu');
    expect(menu.querySelector('[data-lit]')).toHaveTextContent('Family');
    // The admin's own menu has People (F-028)
    expect(within(menu).getByText('People')).toBeInTheDocument();
  });
});
