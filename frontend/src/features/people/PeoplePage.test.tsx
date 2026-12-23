import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LOADED, renderApp } from '../../test/render';
import { setScreenWidth } from '../../test/screen';
import { server, testUser } from '../../test/server';
import type { Invitation, Person } from './peopleApi';

const admin = {
  ...testUser,
  displayName: 'Yulia Biriukova',
  email: 'yulia@example.com',
  isAdmin: true,
};

const person = (
  id: string,
  displayName: string,
  email: string,
  extra: Partial<Person> = {},
): Person => ({
  id,
  displayName,
  email,
  joinedAt: '2026-11-06T10:00:00Z',
  isAdmin: false,
  isYou: false,
  invited: true,
  invitationNote: `For ${displayName.split(' ')[0] ?? ''}`,
  blockedAt: null,
  ...extra,
});

const PEOPLE: Person[] = [
  person(admin.id, 'Yulia Biriukova', 'yulia@example.com', {
    isAdmin: true,
    isYou: true,
    invited: false,
    invitationNote: null,
  }),
  person('p-iryna', 'Iryna Melnyk', 'iryna.melnyk@example.com', {
    joinedAt: '2026-11-08T10:00:00Z',
  }),
  person('p-oksana', 'Oksana Melnychuk', 'oksana.m@example.com', {
    joinedAt: '2026-11-07T10:00:00Z',
    invitationNote: null,
  }),
  person('p-max', 'Max', 'max.trial@example.com', {
    invited: false,
    invitationNote: null,
    joinedAt: '2026-11-01T10:00:00Z',
    blockedAt: '2026-11-10T10:00:00Z',
  }),
];

const link = (
  id: string,
  note: string | null,
  status: Invitation['status'],
  extra: Partial<Invitation> = {},
): Invitation => ({
  id,
  note,
  status,
  createdAt: '2026-11-10T10:00:00Z',
  expiresAt: '2026-11-17T10:00:00Z',
  usedAt: null,
  usedByName: null,
  cancelledAt: null,
  ...extra,
});

const LINKS: Invitation[] = [
  link('l-mom', 'For Mom', 'Waiting'),
  link('l-ira', 'For Ira', 'Used', {
    createdAt: '2026-11-01T10:00:00Z',
    usedAt: '2026-11-06T10:00:00Z',
    usedByName: 'Iryna Melnyk',
  }),
  link('l-taras', 'For Taras', 'Expired', {
    createdAt: '2026-11-03T10:00:00Z',
    expiresAt: '2026-11-10T10:00:00Z',
  }),
];

function adminServer(people: Person[] = PEOPLE) {
  const actions: { url: string; body: unknown }[] = [];
  let links = [...LINKS];
  const idsOf = async (request: Request) => ((await request.json()) as { ids: string[] }).ids;
  server.use(
    http.get('/api/auth/me', () => HttpResponse.json(admin)),
    http.get('/api/admin/people', () => HttpResponse.json(people)),
    http.get('/api/admin/invitations', () => HttpResponse.json(links)),
    // I-006: only waiting links are cancelled; any link is deleted
    http.post('/api/admin/invitations/cancel', async ({ request }) => {
      const ids = await idsOf(request);
      actions.push({ url: '/api/admin/invitations/cancel', body: { ids } });
      const count = links.filter((l) => ids.includes(l.id) && l.status === 'Waiting').length;
      links = links.map((l) =>
        ids.includes(l.id) && l.status === 'Waiting'
          ? { ...l, status: 'Cancelled', cancelledAt: '2026-11-12T10:00:00Z' }
          : l,
      );
      return HttpResponse.json({ count });
    }),
    http.post('/api/admin/invitations/delete', async ({ request }) => {
      const ids = await idsOf(request);
      actions.push({ url: '/api/admin/invitations/delete', body: { ids } });
      const before = links.length;
      links = links.filter((l) => !ids.includes(l.id));
      return HttpResponse.json({ count: before - links.length });
    }),
    http.post('/api/admin/people/:action', async ({ request }) => {
      actions.push({ url: new URL(request.url).pathname, body: await request.json() });
      return new HttpResponse(null, { status: 204 });
    }),
    http.post('/api/admin/invitations', async ({ request }) => {
      actions.push({ url: '/api/admin/invitations', body: await request.json() });
      return HttpResponse.json({
        id: 'l-new',
        token: 'new-token',
        note: 'For Olena',
        expiresAt: '2026-11-19T10:00:00Z',
      });
    }),
  );
  return actions;
}

/** The names in the list, top to bottom. */
function rowNames() {
  return screen
    .getAllByRole('listitem')
    .map((row) => row.querySelector('p > span')?.textContent)
    .filter(Boolean);
}

beforeEach(() => {
  setScreenWidth(1440);
  document.cookie = 'XSRF-TOKEN=token-from-the-api; path=/';
  localStorage.clear();
});

afterEach(() => {
  document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
});

describe('the People page', () => {
  it('is in the admin’s menu under their name and lists everyone without how they sign in', async () => {
    adminServer();
    const user = userEvent.setup();
    renderApp('/people');

    // On People the name's row is marked as the open page; its menu has People (I-058)
    const sidebar = await screen.findByRole('complementary', { name: 'Sidebar' });
    const name = within(sidebar).getByRole('button', { name: admin.displayName });
    expect(name).toHaveAttribute('aria-current', 'page');
    await user.click(name);
    expect(await screen.findByRole('menuitem', { name: 'People' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(await screen.findByText('Iryna Melnyk')).toBeInTheDocument();
    expect(screen.getByText('You, admin')).toBeInTheDocument();
    expect(screen.getByText('“For Iryna”')).toBeInTheDocument();
    expect(screen.queryByText(/Google|Password/)).not.toBeInTheDocument();
  });

  it('is not there for anyone but the admin', async () => {
    const user = userEvent.setup();
    renderApp('/people');

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    const sidebar = screen.getByRole('complementary', { name: 'Sidebar' });
    await user.click(within(sidebar).getByRole('button', { name: testUser.displayName }));
    const menu = await screen.findByRole('menu');
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Dark theme, off', 'Categories', 'Family', 'Settings', 'Sign out']);
  });

  it('finds people by name or email and says when nobody matches', async () => {
    adminServer();
    const user = userEvent.setup();
    renderApp('/people');

    await screen.findByText('Iryna Melnyk');
    await user.type(screen.getByLabelText('Search people'), 'MELNY');
    expect(screen.getByText('2 of 4')).toBeInTheDocument();
    expect(screen.queryByText('Max')).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText('Search people'));
    await user.type(screen.getByLabelText('Search people'), 'zoryana');
    expect(screen.getByRole('heading', { name: 'No one matches “zoryana”' })).toBeInTheDocument();
    // The field's X and the button under the message both clear it; the button is the one the message offers
    const [, clearButton] = screen.getAllByRole('button', { name: 'Clear search' });
    if (!clearButton) throw new Error('Clear search button missing');
    await user.click(clearButton);
    expect(screen.getByText('Max')).toBeInTheDocument();
  });

  it('sorts by a column header and turns the order around on a second click', async () => {
    adminServer();
    const user = userEvent.setup();
    renderApp('/people');

    await screen.findByText('Iryna Melnyk');
    expect(rowNames()).toEqual(['Iryna Melnyk', 'Max', 'Oksana Melnychuk', 'Yulia Biriukova']);

    await user.click(screen.getByRole('button', { name: 'Joined' }));
    expect(rowNames()).toEqual(['Iryna Melnyk', 'Oksana Melnychuk', 'Yulia Biriukova', 'Max']);
    expect(
      screen.getByRole('button', { name: 'Joined, sorted: Newest first' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Joined/ }));
    expect(rowNames()).toEqual(['Max', 'Yulia Biriukova', 'Oksana Melnychuk', 'Iryna Melnyk']);

    // The admin, links by their note, a link without one, then accounts from before invites
    await user.click(screen.getByRole('button', { name: 'Invited with' }));
    expect(rowNames()).toEqual(['Yulia Biriukova', 'Iryna Melnyk', 'Oksana Melnychuk', 'Max']);
  });

  it('sorts from a menu on the phone', async () => {
    setScreenWidth(375);
    adminServer();
    const user = userEvent.setup();
    renderApp('/people');

    await screen.findByText('Iryna Melnyk');
    await user.click(screen.getByRole('button', { name: 'Sort: Name, A to Z' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Name, Z to A' }));
    expect(rowNames()).toEqual(['Yulia Biriukova', 'Oksana Melnychuk', 'Max', 'Iryna Melnyk']);
    expect(screen.getByRole('button', { name: 'Sort: Name, Z to A' })).toBeInTheDocument();
  });

  it('blocks everyone picked after asking', async () => {
    const actions = adminServer();
    const user = userEvent.setup();
    renderApp('/people');

    await user.click(await screen.findByRole('checkbox', { name: 'Select Iryna Melnyk' }));
    await user.click(screen.getByRole('checkbox', { name: 'Select Oksana Melnychuk' }));
    const bar = screen.getByRole('region', { name: 'Selected people' });
    expect(bar).toHaveTextContent('2 selected');

    await user.click(within(bar).getByRole('button', { name: 'Block' }));
    const dialog = await screen.findByRole('dialog', { name: 'Block 2 people?' });
    await user.click(within(dialog).getByRole('button', { name: 'Block 2' }));

    expect(await screen.findByText('2 people are blocked')).toBeInTheDocument();
    expect(actions).toEqual([
      { url: '/api/admin/people/block', body: { userIds: ['p-iryna', 'p-oksana'] } },
    ]);
  });

  it('picks at most 200 people at a time, the most one action takes', async () => {
    const many = Array.from({ length: 205 }, (_, i) => {
      const n = String(i + 1).padStart(3, '0');
      return person(`p-${n}`, `Test ${n}`, `test-${n}@example.com`);
    });
    const actions = adminServer([...PEOPLE, ...many]);
    const user = userEvent.setup();
    renderApp('/people');

    // By label, not by role: a role query works out every element's role and name, which takes seconds over 209
    // rows and timed out on a busy laptop (I-014)
    await user.click(await screen.findByLabelText('Select all shown'));
    const bar = screen.getByLabelText('Selected people');
    expect(bar).toHaveTextContent('200 selected');
    expect(bar).toHaveTextContent('That’s the most at once');
    // The list goes by name: the last tests are past the 200 and can't be added
    expect(screen.getByLabelText('Select Test 197')).toBeChecked();
    expect(screen.getByLabelText('Select Test 198')).toBeDisabled();
    expect(screen.getByLabelText('Select all shown')).toBeChecked();

    await user.click(within(bar).getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete 200 accounts?' });
    await user.type(within(dialog).getByLabelText('Type DELETE to confirm'), 'delete');
    await user.click(within(dialog).getByRole('button', { name: 'Delete 200 accounts' }));

    expect(await screen.findByText('200 accounts are deleted')).toBeInTheDocument();
    const [deleted] = actions;
    expect(deleted?.url).toBe('/api/admin/people/delete');
    expect((deleted?.body as { userIds: string[] }).userIds).toHaveLength(200);
    // About 3 s on its own (209 rows render twice when all are picked): a busy machine needs more than the default
    // 5 s (I-014)
  }, 15_000);

  it('says why when the API refuses the request itself', async () => {
    adminServer();
    server.use(
      http.post('/api/admin/people/block', () =>
        HttpResponse.json(
          { status: 400, errors: { userIds: ['Select at most 200 people at a time.'] } },
          { status: 400 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderApp('/people');

    await user.click(await screen.findByRole('checkbox', { name: 'Select Iryna Melnyk' }));
    await user.click(screen.getByRole('checkbox', { name: 'Select Oksana Melnychuk' }));
    await user.click(
      within(screen.getByRole('region', { name: 'Selected people' })).getByRole('button', {
        name: 'Block',
      }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Block 2 people?' });
    await user.click(within(dialog).getByRole('button', { name: 'Block 2' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Select at most 200 people at a time.',
    );
  });

  it('has no check box or menu for the admin’s own row', async () => {
    adminServer();
    renderApp('/people');

    await screen.findByText('Iryna Melnyk');
    expect(
      screen.queryByRole('checkbox', { name: 'Select Yulia Biriukova' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Actions for Yulia Biriukova' }),
    ).not.toBeInTheDocument();
  });

  it('deletes one person from the row’s menu only after their email is typed in', async () => {
    const actions = adminServer();
    const user = userEvent.setup();
    renderApp('/people');

    await user.click(await screen.findByRole('button', { name: 'Actions for Max' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete account' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Max’s account?' });
    const confirm = within(dialog).getByRole('button', { name: 'Delete account' });
    expect(confirm).toBeDisabled();

    await user.type(
      within(dialog).getByLabelText('Type max.trial@example.com to confirm'),
      'MAX.trial@example.com',
    );
    expect(confirm).toBeEnabled();
    await user.click(confirm);

    expect(await screen.findByText('Max’s account is deleted')).toBeInTheDocument();
    expect(actions).toEqual([{ url: '/api/admin/people/delete', body: { userIds: ['p-max'] } }]);
  });

  it('unblocks a blocked person from the row’s menu', async () => {
    const actions = adminServer();
    const user = userEvent.setup();
    renderApp('/people');

    await user.click(await screen.findByRole('button', { name: 'Actions for Max' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Unblock' }));

    expect(await screen.findByText('Max can sign in again')).toBeInTheDocument();
    expect(actions).toEqual([{ url: '/api/admin/people/unblock', body: { userIds: ['p-max'] } }]);
  });
});

describe('a list that couldn’t load (I-059)', () => {
  it.each([
    ['/people', '/api/admin/people', 'Couldn’t load the people.'],
    ['/people/links', '/api/admin/invitations', 'Couldn’t load the invite links.'],
  ])('on %s says so, what to do, and tries again', async (page, request, message) => {
    adminServer();
    server.use(http.get(request, () => new HttpResponse(null, { status: 500 }), { once: true }));
    renderApp(page);

    const alert = await screen.findByRole('alert', {}, LOADED);
    expect(alert).toHaveTextContent(`${message} Check the connection and try again.`);
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });
});

describe('invite links', () => {
  it('groups the links: Waiting open, Used and Expired and canceled folded until opened, remembering it (B-027)', async () => {
    adminServer();
    const user = userEvent.setup();
    const { unmount } = renderApp('/people/links');

    expect(await screen.findByText('For Mom')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Waiting' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Used' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Expired and canceled' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel the link For Mom' })).toBeInTheDocument();
    // The folded groups' links aren't on the page, and there is no one list's head
    const used = screen.getByRole('button', { name: /Used/ });
    expect(used).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('For Ira')).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Select all links' })).not.toBeInTheDocument();

    await user.click(used);
    // The group's title says the status, so the row says it in words, without a tag
    expect(screen.getByText('Used by Iryna Melnyk on 6 Nov')).toBeInTheDocument();
    expect(screen.queryByText('For Taras')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Expired and canceled/ }));
    expect(screen.getByText('Expired on 10 Nov')).toBeInTheDocument();
    // Waiting folds too (I-006)
    await user.click(screen.getByRole('button', { name: /Waiting/ }));
    expect(screen.getByRole('button', { name: /Waiting/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.queryByText('For Mom')).not.toBeInTheDocument();
    expect(
      screen.getByText(/deleted automatically 30 days after they stop working/),
    ).toBeInTheDocument();
    unmount();

    renderApp('/people/links');
    expect(await screen.findByText('For Ira')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Used/ })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: /Waiting/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('shows only the groups that have links (I-032)', async () => {
    adminServer();
    server.use(
      http.get('/api/admin/invitations', () =>
        HttpResponse.json(LINKS.filter((item) => item.status !== 'Used')),
      ),
    );
    renderApp('/people/links');

    expect(await screen.findByRole('heading', { name: 'Waiting' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Expired and canceled' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Used' })).not.toBeInTheDocument();
  });

  it('says there are no links yet, with no groups (I-032)', async () => {
    adminServer();
    server.use(http.get('/api/admin/invitations', () => HttpResponse.json([])));
    renderApp('/people/links');

    expect(
      await screen.findByText('No invite links yet. Make one with New invite link.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Waiting' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Select all/ })).not.toBeInTheDocument();
  });

  it('selects a whole folded group and deletes it after one confirmation', async () => {
    const actions = adminServer();
    const user = userEvent.setup();
    renderApp('/people/links');

    const usedAll = await screen.findByRole('checkbox', { name: 'Select all used links' });
    await user.click(usedAll);
    expect(screen.getByText('1 selected', { selector: 'span span' })).toBeInTheDocument();
    expect(usedAll).toBeChecked();
    // The group stays folded
    expect(screen.getByRole('button', { name: /Used/ })).toHaveAttribute('aria-expanded', 'false');
    const bar = screen.getByRole('region', { name: 'Selected links' });
    // Nothing waiting is picked: no Cancel links
    expect(within(bar).getByText('1 selected')).toBeInTheDocument();
    expect(within(bar).queryByRole('button', { name: /Cancel/ })).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('checkbox', { name: 'Select all expired and canceled links' }),
    );
    expect(within(bar).getByText('2 selected')).toBeInTheDocument();
    await user.click(within(bar).getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete 2 links?' });
    expect(within(dialog).getByText(/used by Iryna Melnyk/)).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Whoever joined with one keeps their account/),
    ).toBeInTheDocument();
    expect(within(dialog).queryByText(/still work/)).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Delete 2 links' }));

    expect(await screen.findByText('2 links deleted')).toBeInTheDocument();
    expect(actions).toEqual([
      { url: '/api/admin/invitations/delete', body: { ids: ['l-ira', 'l-taras'] } },
    ]);
    expect(screen.queryByRole('region', { name: 'Selected links' })).not.toBeInTheDocument();
  });

  it('warns that a waiting link stops working when it is deleted', async () => {
    adminServer();
    const user = userEvent.setup();
    renderApp('/people/links');

    await user.click(await screen.findByRole('checkbox', { name: 'Select For Mom' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    const dialog = await screen.findByRole('dialog', { name: 'Delete “For Mom”?' });
    expect(within(dialog).getByText(/This link still works/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Keep it' }));
    expect(screen.getByText('For Mom')).toBeInTheDocument();
  });

  it('cancels only the waiting ones of the picked links', async () => {
    const actions = adminServer();
    const user = userEvent.setup();
    renderApp('/people/links');

    await user.click(await screen.findByRole('checkbox', { name: 'Select For Mom' }));
    await user.click(
      screen.getByRole('checkbox', { name: 'Select all expired and canceled links' }),
    );
    const bar = screen.getByRole('region', { name: 'Selected links' });
    expect(within(bar).getByText('2 selected')).toBeInTheDocument();
    await user.click(within(bar).getByRole('button', { name: /Cancel/ }));

    const dialog = await screen.findByRole('dialog', { name: 'Cancel “For Mom”?' });
    // The link moves to its group (B-027)
    expect(within(dialog).getByText(/It moves to Expired and canceled/)).toBeInTheDocument();
    expect(
      within(dialog).getByText('The other selected link doesn’t work anymore and stays as it is.'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel link' }));

    expect(await screen.findByText('Link canceled')).toBeInTheDocument();
    expect(actions).toEqual([{ url: '/api/admin/invitations/cancel', body: { ids: ['l-mom'] } }]);
  });

  it('makes a new link with a note and shows it once with Copy link', async () => {
    const actions = adminServer();
    const user = userEvent.setup();
    renderApp('/people');

    await user.click(await screen.findByRole('button', { name: 'New invite link' }));
    const form = await screen.findByRole('dialog', { name: 'New invite link' });
    await user.type(
      within(form).getByLabelText('Who is it for? (optional, only you see it)'),
      'For Olena',
    );
    await user.click(within(form).getByRole('button', { name: 'Create link' }));

    const ready = await screen.findByRole('dialog', { name: 'Your invite link is ready' });
    expect(within(ready).getByLabelText('Invite link')).toHaveValue(
      `${window.location.origin}/invite/new-token`,
    );
    expect(within(ready).getByText(/works once, until 19 Nov 2026/)).toBeInTheDocument();
    expect(within(ready).getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
    expect(actions).toEqual([{ url: '/api/admin/invitations', body: { note: 'For Olena' } }]);
  });
});
