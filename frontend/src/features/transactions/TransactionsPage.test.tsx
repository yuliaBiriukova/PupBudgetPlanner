import type { QueryClient } from '@tanstack/react-query';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import dayjs from 'dayjs';
import { http, HttpResponse } from 'msw/http';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { DESKTOP_QUERY } from '../../app/shell/sections';
import { formatMoney } from '../../shared/format/money';
import { queryAnswered } from '../../test/queries';
import { gate, LOADED, renderApp } from '../../test/render';
import { setScreenWidth } from '../../test/screen';
import { server } from '../../test/server';
import type { AccountsOverview } from '../accounts/accountsApi';
import { OVERVIEW, TOTAL } from '../accounts/accountsTestData';
import { plannedMonth } from '../budget/budgetTestData';
import { DEFAULT_CATEGORIES } from '../categories/categoriesTestData';
import { OLENA_ID } from '../family/familyTestData';
import { TAX_SETTINGS } from '../taxes/taxesTestData';
import { addDays, today } from './days';
import { FORM_HEIGHT_KEY } from './formHeight';
import {
  noteSuggestionsQuery,
  ratesQuery,
  type SaveTransactionRequest,
  type Transaction,
  type TransactionSuggestions,
  type TransactionType,
} from './transactionsApi';
import { EXPENSE_NOTES, fakeNotes, fakePage, fakeSummary, twoMonths } from './transactionsFakeApi';
import { categoryId } from './transactionsTestData';

/** The one element a query found, for userEvent (no non-null assertions). */
function only(elements: HTMLElement[], at = 0): HTMLElement {
  const element = elements.at(at);
  if (!element) throw new Error('Nothing found');
  return element;
}

/**
 * The tests' today (B-030): the clock is set to it before each test, and the data below is built from it. A fixed day
 * in 2026, after October 2026's data (`MONTH`) and after 1 November: in another year the receipts' titles would carry
 * their year.
 */
const TODAY = '2026-11-20';

const NONE: TransactionSuggestions = { lastAccounts: [], lastCategories: [], mostUsed: [] };

/** The prototype's latest transactions, today's first. */
const LATEST: Transaction[] = [
  {
    id: 't1',
    ownerId: OLENA_ID,
    type: 'Expense',
    date: TODAY,
    accountId: 'mono',
    accountName: 'Mono black',
    currency: 'UAH',
    categoryId: categoryId('Groceries'),
    categoryName: 'Groceries',
    amount: 612,
    note: 'Silpo',
  },
  {
    id: 't2',
    ownerId: OLENA_ID,
    type: 'Income',
    date: addDays(TODAY, -1),
    accountId: 'privat',
    accountName: 'Privat card',
    currency: 'UAH',
    categoryId: categoryId('Salary', 'Income'),
    categoryName: 'Salary',
    amount: 62000,
    note: 'October',
  },
  {
    id: 't3',
    ownerId: OLENA_ID,
    type: 'Expense',
    date: '2026-10-12',
    accountId: 'mono-usd',
    accountName: 'Mono dollars',
    currency: 'USD',
    categoryId: categoryId('Spotify'),
    categoryName: 'Spotify',
    amount: 11,
    note: null,
  },
];

/** The NBU's rates of the day the form asks for (F-019). */
const RATES = {
  date: TODAY,
  status: 'Current',
  rates: [
    { currency: 'EUR', rate: 48.71 },
    { currency: 'USD', rate: 45.53 },
  ],
};

interface Sent {
  method: string;
  url: string;
  body: unknown;
}

/** The API: accounts, categories, these transactions and suggestions; returns what the app sent. */
function transactionsServer({
  latest = LATEST,
  suggestions = NONE,
  overview = OVERVIEW,
  rates = RATES,
}: {
  latest?: Transaction[];
  suggestions?: TransactionSuggestions;
  overview?: AccountsOverview;
  /** The NBU rates the API gives for any day (F-019). */
  rates?: { date: string | null; status: string; rates: { currency: string; rate: number }[] };
} = {}) {
  const sent: Sent[] = [];
  const saved = (body: SaveTransactionRequest, id = 'new') => {
    const account = overview.accounts.find((item) => item.id === body.accountId);
    const before = account?.balance ?? 0;
    const after = before + (body.type === 'Income' ? body.amount : -body.amount);
    // A transfer: its To gets what the bank gave, or the amount itself in one currency
    const to = overview.accounts.find((item) => item.id === body.toAccountId);
    const toAmount = body.toAmount ?? body.amount;
    return {
      transaction: {
        ...body,
        id,
        accountName: account?.name ?? '',
        currency: account?.currency ?? 'UAH',
        categoryName: body.type === 'Transfer' ? null : 'Saved',
        ...(to && { toAccountName: to.name, toCurrency: to.currency, toAmount }),
      },
      balances: [
        { accountId: body.accountId, before, after },
        ...(to ? [{ accountId: to.id, before: to.balance, after: to.balance + toAmount }] : []),
      ],
    };
  };
  server.use(
    http.get('/api/accounts', () => HttpResponse.json(overview)),
    http.get('/api/accounts/total', () => HttpResponse.json(TOTAL)),
    http.get('/api/categories', () => HttpResponse.json(DEFAULT_CATEGORIES)),
    http.get('/api/transactions', ({ request }) =>
      HttpResponse.json(fakePage(latest, new URL(request.url).searchParams)),
    ),
    http.get('/api/transactions/summary', ({ request }) =>
      HttpResponse.json(fakeSummary(latest, new URL(request.url).searchParams)),
    ),
    http.get('/api/transactions/suggestions', () => HttpResponse.json(suggestions)),
    http.get('/api/transactions/notes', ({ request }) =>
      HttpResponse.json(fakeNotes(EXPENSE_NOTES, new URL(request.url).searchParams)),
    ),
    http.get('/api/rates', () => HttpResponse.json(rates)),
    http.post('/api/transactions', async ({ request }) => {
      const body = (await request.json()) as SaveTransactionRequest;
      sent.push({ method: 'POST', url: '/api/transactions', body });
      return HttpResponse.json(saved(body));
    }),
    http.put('/api/transactions/:id', async ({ request, params }) => {
      const body = (await request.json()) as SaveTransactionRequest;
      sent.push({ method: 'PUT', url: `/api/transactions/${String(params.id)}`, body });
      return HttpResponse.json(saved(body, String(params.id)));
    }),
    http.delete('/api/transactions/:id', ({ params }) => {
      sent.push({ method: 'DELETE', url: `/api/transactions/${String(params.id)}`, body: null });
      return HttpResponse.json({ balances: [{ accountId: 'mono', before: 48211, after: 48823 }] });
    }),
  );
  return sent;
}

beforeEach(() => {
  setScreenWidth(1440);
  document.cookie = 'XSRF-TOKEN=token-from-the-api; path=/';
  // The tests' fixed day (TODAY, B-030); only Date is faked, so the page's timers run as usual
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${TODAY}T12:00:00`));
});

afterEach(() => {
  vi.useRealTimers();
  document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
});

/** Opens the form with the sidebar's button; on the phone with the floating + and its Expense (I-030, I-055). */
async function openForm() {
  if (window.matchMedia(DESKTOP_QUERY).matches) {
    await userEvent.click(
      only(await screen.findAllByRole('button', { name: 'Add transaction' }, LOADED)),
    );
  } else {
    await userEvent.click(await screen.findByRole('button', { name: 'Add a transaction' }, LOADED));
    await userEvent.click(screen.getByRole('button', { name: 'Add expense' }));
  }
  const form = await screen.findByRole('dialog', { name: 'Add expense' });
  await within(form).findByText('Amount');
  return form;
}

/** The category pills. */
const pills = (form: HTMLElement) => within(form).getByRole('radiogroup', { name: 'Category' });

/** Picks an account from the form's account field. */
async function pickAccount(form: HTMLElement, name: string) {
  await userEvent.click(within(form).getByRole('button', { name: /^Account:/ }));
  const list = await screen.findByRole('dialog', { name: 'Account' });
  await userEvent.click(within(list).getByRole('button', { name: new RegExp(`^${name}`) }));
}

/** The month's receipts, the period's totals and its calendar come from these (F-020). */
const MONTH = twoMonths('2026-10-29');

/** The accounts with transactions on them: the page isn't the "No transactions yet" one. */
const USED: AccountsOverview = {
  ...OVERVIEW,
  accounts: OVERVIEW.accounts.map((account) => ({ ...account, transactionCount: 12 })),
};

/** An amount as the page shows it, with plain spaces: the text matchers make the page's no-break ones plain too. */
const money = (value: number) => formatMoney(value, 'UAH').replace(/\u00a0/g, ' ');

describe('the Transactions page', () => {
  it('shows a month as receipts by day, newest first, each with what the day cost', async () => {
    transactionsServer();
    renderApp('/transactions');

    const todays = await screen.findByRole('region', { name: /^Today, / }, LOADED);
    expect(within(todays).getByRole('button', { name: /Groceries/ })).toHaveTextContent(
      'Groceries−612 ₴Mono black, Silpo',
    );
    expect(todays).toHaveTextContent('Total−612 ₴');
    const yesterday = screen.getByRole('region', { name: /^Yesterday, / });
    expect(within(yesterday).getByRole('button', { name: /Salary/ })).toHaveTextContent(
      'Salary+62 000 ₴Privat card, October',
    );
    expect(yesterday).toHaveTextContent('Received+62 000 ₴');
    // This month only: 12 October is another month unless today is in October
    if (!today().startsWith('2026-10')) {
      expect(screen.queryByRole('button', { name: /Spotify/ })).not.toBeInTheDocument();
    }
  });

  it('puts the month’s spent and received on top, with how much of what came in is spent', async () => {
    transactionsServer({ latest: MONTH, overview: USED });
    renderApp('/transactions?month=2026-10');

    const totals = await screen.findByRole('region', { name: 'Totals' }, LOADED);
    const summary = fakeSummary(MONTH, new URLSearchParams('from=2026-10-01&to=2026-10-31'));
    await waitFor(() => {
      expect(totals).toHaveTextContent(money(summary.spent));
    }, LOADED);
    expect(totals).toHaveTextContent(`+${money(summary.received)}`);
    expect(
      within(totals).getByRole('img', {
        name: `${String(Math.round((summary.spent / summary.received) * 100))}% of what came in is spent`,
      }),
    ).toBeInTheDocument();
    expect(
      within(totals).getByRole('button', { name: /^Period:\s*October 2026$/ }),
    ).toBeInTheDocument();
    expect(within(totals).getByRole('button', { name: 'Previous month' })).toBeEnabled();
  });

  it('shows only a category picked in Where it went, with its own totals', async () => {
    transactionsServer({ latest: MONTH, overview: USED });
    renderApp('/transactions?month=2026-10');

    const where = await screen.findByRole('region', { name: 'Where it went' }, LOADED);
    await userEvent.click(
      await within(where).findByRole('button', { name: /^Eating out/ }, LOADED),
    );

    expect(
      await screen.findByRole('button', { name: 'Showing Eating out only. Show all categories' }),
    ).toBeInTheDocument();
    // The list is there with Eating out's lines and no others: not still loading, nor the month's before it
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: /^Eating out−/ }).length).toBeGreaterThan(0);
      expect(screen.queryByRole('button', { name: /^Groceries−/ })).not.toBeInTheDocument();
    }, LOADED);
    expect(screen.getByText('Spent on what’s selected')).toBeInTheDocument();
  });

  it('shows only a day tapped in the calendar, and the month again; a day with a transfer says so', async () => {
    transactionsServer({ latest: MONTH, overview: USED });
    renderApp('/transactions?month=2026-10');

    const days = await screen.findByRole('region', { name: 'Days of October' }, LOADED);
    // The 15th has a transfer (dollars into Mono black): it says so, as a day with income does
    expect(
      await within(days).findByRole(
        'button',
        { name: /^Thursday 15 October: .*, a transfer$/ },
        LOADED,
      ),
    ).toBeInTheDocument();
    await userEvent.click(within(days).getByRole('button', { name: /^Thursday 1 October/ }));

    expect(await screen.findByText('Only Thursday, 1 Oct')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByRole('region', { name: /, \d+ Oct$/ })).toHaveLength(1);
    });
    await userEvent.click(screen.getByRole('button', { name: 'Show all of October' }));
    await waitFor(() => {
      expect(screen.getAllByRole('region', { name: /, \d+ Oct$/ }).length).toBeGreaterThan(1);
    });
  });

  it('shows the neighbour months’ days as dates, and a tap on one opens its month on that day (I-036)', async () => {
    transactionsServer({ latest: MONTH, overview: USED });
    renderApp('/transactions?month=2026-10');

    const days = await screen.findByRole('region', { name: 'Days of October' }, LOADED);
    // Whole weeks: Monday 28 September before the 1st, Sunday 1 November after the 31st; only their dates
    expect(
      await within(days).findByRole(
        'button',
        { name: 'Sunday 1 November, opens November' },
        LOADED,
      ),
    ).toBeEnabled();
    await userEvent.click(
      within(days).getByRole('button', { name: 'Monday 28 September, opens September' }),
    );

    expect(await screen.findByText('Only Monday, 28 Sep')).toBeInTheDocument();
    const totals = screen.getByRole('region', { name: 'Totals' });
    expect(
      within(totals).getByRole('button', { name: /^Period:\s*September 2026$/ }),
    ).toBeInTheDocument();
    const september = await screen.findByRole('region', { name: 'Days of September' });
    expect(
      within(september).getByRole('button', { name: /^Monday 28 September: / }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('opens on the phone with the Filters button; the sheet’s picks show as chips', async () => {
    setScreenWidth(375);
    transactionsServer({ latest: MONTH, overview: USED });
    renderApp('/transactions?month=2026-10');

    await userEvent.click(await screen.findByRole('button', { name: 'Filters' }, LOADED));
    const sheet = await screen.findByRole('dialog', { name: 'Filters' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Wallet' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Expenses' }));
    const count = fakeSummary(
      MONTH,
      new URLSearchParams('from=2026-10-01&to=2026-10-31&accountId=cash&type=Expense'),
    ).count;
    await userEvent.click(
      await within(sheet).findByRole(
        'button',
        { name: `Show ${String(count)} transactions` },
        LOADED,
      ),
    );

    expect(
      await screen.findByRole('button', { name: 'Clear account: Wallet' }, LOADED),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear type: Expenses' })).toBeInTheDocument();
    expect(screen.getByLabelText('2 on')).toHaveTextContent('2');
    // Several sheet steps and a Back step to wait for: slower than most when the whole suite runs at once
  }, 15_000);

  it('keeps the sheet’s picks as it closes: they never drop out on their way into the address (B-017)', async () => {
    setScreenWidth(375);
    transactionsServer({ latest: MONTH, overview: USED });
    const { router } = renderApp('/transactions?month=2026-10');

    await userEvent.click(await screen.findByRole('button', { name: 'Filters' }, LOADED));
    const sheet = await screen.findByRole('dialog', { name: 'Filters' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Wallet' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Expenses' }));
    const count = fakeSummary(
      MONTH,
      new URLSearchParams('from=2026-10-01&to=2026-10-31&accountId=cash&type=Expense'),
    ).count;
    const show = await within(sheet).findByRole(
      'button',
      { name: `Show ${String(count)} transactions` },
      LOADED,
    );

    // Every change of the page from here on: the picks' chip is there each time, and no summary is asked for
    // without them
    let dropped = false;
    const watch = new MutationObserver(() => {
      if (!document.querySelector('[aria-label="Clear account: Wallet"]')) dropped = true;
    });
    watch.observe(document.body, { childList: true, subtree: true });
    onTestFinished(() => {
      watch.disconnect();
    });
    const unfiltered: string[] = [];
    const onRequest = ({ request }: { request: Request }) => {
      const url = new URL(request.url);
      if (url.pathname.startsWith('/api/transactions') && !url.searchParams.has('accountId')) {
        unfiltered.push(url.pathname + url.search);
      }
    };
    server.events.on('request:start', onRequest);
    onTestFinished(() => {
      server.events.removeListener('request:start', onRequest);
    });
    await userEvent.click(show);

    await waitFor(() => {
      expect(router.state.location.search).toBe('?month=2026-10&account=cash&type=expense');
    }, LOADED);
    expect(
      await screen.findByRole('button', { name: 'Clear account: Wallet' }, LOADED),
    ).toBeInTheDocument();
    expect(dropped).toBe(false);
    expect(unfiltered).toEqual([]);
  }, 15_000);

  it('says nothing was found and clears the filters', async () => {
    transactionsServer({ latest: MONTH, overview: USED });
    renderApp('/transactions?month=2026-10&account=mono-usd&type=income');

    expect(await screen.findByText('Nothing found', {}, LOADED)).toBeInTheDocument();
    expect(
      screen.getByText('No transactions match these filters in October 2026.'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findAllByRole('region', { name: /, \d+ Oct$/ })).not.toHaveLength(0);
  });

  it('loads more as the end of the list comes near, the day’s total already whole', async () => {
    // The end of the list is always in sight: every page loads in turn
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        private readonly callback: IntersectionObserverCallback;
        constructor(callback: IntersectionObserverCallback) {
          this.callback = callback;
        }
        observe = () => {
          setTimeout(() => {
            this.callback([{ isIntersecting: true } as IntersectionObserverEntry], this as never);
          });
        };
        disconnect = vi.fn();
      },
    );
    transactionsServer({ latest: MONTH, overview: USED });
    renderApp('/transactions?month=2026-10');

    const october = MONTH.filter((item) => item.date.startsWith('2026-10'));
    expect(october.length).toBeGreaterThan(30);
    expect(await screen.findByText('That’s all of October 2026.', {}, LOADED)).toBeInTheDocument();
    const lines = screen
      .getAllByRole('region', { name: /, \d+ Oct$/ })
      .flatMap((receipt) => within(receipt).getAllByRole('button'));
    expect(lines).toHaveLength(october.length);
    // A day's foot is its whole total, as the summary has it
    const first = fakeSummary(MONTH, new URLSearchParams('from=2026-10-01&to=2026-10-01'));
    expect(screen.getByRole('region', { name: 'Thursday, 1 Oct' })).toHaveTextContent(
      `Total−${money(first.spent)}`,
    );
    vi.unstubAllGlobals();
  });

  it('adds a transaction from the slip, with the one picked account', async () => {
    transactionsServer({ latest: MONTH, overview: USED });
    renderApp('/transactions?month=2026-10&account=privat');

    const totals = await screen.findByRole('region', { name: 'Totals' }, LOADED);
    await userEvent.click(within(totals).getByRole('button', { name: 'Add transaction' }));
    const form = await screen.findByRole('dialog', { name: 'Add expense' }, LOADED);
    expect(
      await within(form).findByRole('button', { name: /^Account:/ }, LOADED),
    ).toHaveTextContent('Privat card');
  });

  it('adds on the day tapped in the calendar, from the sidebar and the slip (I-025)', async () => {
    const sent = transactionsServer({ latest: MONTH, overview: USED });
    renderApp('/transactions?month=2026-10');

    const days = await screen.findByRole('region', { name: 'Days of October' }, LOADED);
    await userEvent.click(
      await within(days).findByRole('button', { name: /^Thursday 1 October/ }, LOADED),
    );
    expect(await screen.findByText('Only Thursday, 1 Oct')).toBeInTheDocument();

    const fromSidebar = await openForm();
    expect(within(fromSidebar).getByRole('radio', { name: 'Thursday, 1 Oct 2026' })).toBeChecked();
    await userEvent.click(within(fromSidebar).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Add expense' })).not.toBeInTheDocument();
    });

    const totals = screen.getByRole('region', { name: 'Totals' });
    await userEvent.click(within(totals).getByRole('button', { name: 'Add transaction' }));
    const form = await screen.findByRole('dialog', { name: 'Add expense' });
    await within(form).findByText('Amount');
    expect(within(form).getByRole('radio', { name: 'Thursday, 1 Oct 2026' })).toBeChecked();
    await userEvent.type(within(form).getByLabelText('Amount'), '45');
    await userEvent.click(within(form).getByRole('radio', { name: 'Rent' }));
    await userEvent.click(within(form).getByRole('button', { name: 'Save expense' }));

    await waitFor(() => {
      expect((sent[0]?.body as SaveTransactionRequest).date).toBe('2026-10-01');
    });
  });

  it('adds on today again once the day is unpicked or the page left (I-025)', async () => {
    transactionsServer({ latest: MONTH, overview: USED });
    renderApp('/transactions?month=2026-10&day=2026-10-01');
    const todays = dayjs(today()).format('dddd, D MMM YYYY');

    await userEvent.click(
      await screen.findByRole('button', { name: 'Show all of October' }, LOADED),
    );
    const unpicked = await openForm();
    expect(within(unpicked).getByRole('radio', { name: todays })).toBeChecked();
    await userEvent.click(within(unpicked).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Add expense' })).not.toBeInTheDocument();
    });

    await userEvent.click(
      await within(await screen.findByRole('region', { name: 'Days of October' })).findByRole(
        'button',
        { name: /^Thursday 1 October/ },
      ),
    );
    expect(await screen.findByText('Only Thursday, 1 Oct')).toBeInTheDocument();
    await userEvent.click(only(screen.getAllByRole('link', { name: 'Accounts' })));
    await userEvent.click(
      await screen.findByRole('button', { name: 'Add a transaction from Privat card' }, LOADED),
    );
    const fromCard = await screen.findByRole('dialog', { name: 'Add expense' });
    await within(fromCard).findByText('Amount');
    expect(within(fromCard).getByRole('radio', { name: todays })).toBeChecked();
  });

  it('has no + on the phone’s slip: the floating + adds there (I-055)', async () => {
    setScreenWidth(375);
    transactionsServer({ latest: MONTH, overview: USED });
    renderApp('/transactions?month=2026-10');

    // The slip has drawn its figures, so a missing + isn't one still to come
    const totals = await screen.findByRole('region', { name: 'Totals' }, LOADED);
    expect(await within(totals).findByText('Spent')).toBeInTheDocument();
    expect(within(totals).queryByRole('button', { name: 'Add transaction' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add a transaction' })).toBeInTheDocument();
  });

  it('opens the form on an income on the picked day from the phone’s + (I-030)', async () => {
    setScreenWidth(375);
    transactionsServer({ latest: MONTH, overview: USED });
    renderApp('/transactions?month=2026-10&day=2026-10-01');

    await userEvent.click(await screen.findByRole('button', { name: 'Add a transaction' }, LOADED));
    await userEvent.click(screen.getByRole('button', { name: 'Add income' }));
    const form = await screen.findByRole('dialog', { name: 'Add income' });
    await within(form).findByText('Amount');
    expect(within(form).getByRole('radio', { name: 'Thursday, 1 Oct 2026' })).toBeChecked();
    expect(within(form).getByRole('radio', { name: 'Income' })).toBeChecked();
    expect(within(form).getByRole('radio', { name: 'Salary' })).toBeInTheDocument();
  });

  it('tells how to add on an empty day and month (I-030)', async () => {
    transactionsServer({ latest: [], overview: USED });
    renderApp('/transactions?month=2026-10&day=2026-10-01');

    expect(await screen.findByText('Nothing on this day', {}, LOADED)).toBeInTheDocument();
    expect(
      screen.getByText(
        'Nothing was added on Thursday, 1 Oct. Add an expense, an income or a transfer with the +.',
      ),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Show all of October' }));
    expect(
      await screen.findByText(/^Nothing was added in October.* with the \+\.$/),
    ).toBeInTheDocument();
  });

  it('explains what to do when there is nothing yet', async () => {
    transactionsServer({ latest: [] });
    renderApp('/transactions');

    expect(await screen.findByText('No transactions yet', {}, LOADED)).toBeInTheDocument();
    await userEvent.click(only(screen.getAllByRole('button', { name: 'Add transaction' }), -1));
    expect(await screen.findByRole('dialog', { name: 'Add expense' })).toBeInTheDocument();
  });

  it('says so when the list could not be loaded', async () => {
    transactionsServer();
    server.use(http.get('/api/transactions', () => new HttpResponse(null, { status: 500 })));
    renderApp('/transactions');

    expect(await screen.findByRole('alert', {}, LOADED)).toHaveTextContent(
      'Couldn’t load your transactions.',
    );
  });
});

/** The planned month with Rent and Food as this page's Rent and Groceries, so the form shows their budget lines. */
function plannedHere(month: string) {
  const planned = plannedMonth(month);
  const ids: Record<string, string> = { Rent: categoryId('Rent'), Food: categoryId('Groceries') };
  return {
    ...planned,
    groups: planned.groups.map((group) => ({
      ...group,
      categories: group.categories.map((category) => ({
        ...category,
        id: ids[category.name] ?? category.id,
      })),
    })),
  };
}

describe('adding a transaction', () => {
  it('picks the last account and the category last used with it; the amount is typed on the desktop', async () => {
    const sent = transactionsServer({
      suggestions: {
        ...NONE,
        lastAccounts: [{ type: 'Expense', accountId: 'cash' }],
        lastCategories: [
          { type: 'Expense', accountId: 'cash', categoryId: categoryId('Eating out') },
        ],
      },
    });
    renderApp('/transactions');

    const form = await openForm();
    expect(within(form).getByRole('button', { name: /^Account:/ })).toHaveTextContent('Wallet');
    expect(within(form).getByRole('radio', { name: 'Eating out' })).toBeChecked();
    expect(within(form).getByLabelText('Amount')).toHaveFocus();
    await userEvent.type(within(form).getByLabelText('Amount'), '1200+350');
    expect(within(form).getByLabelText('Amount')).toHaveValue('1 200 + 350');
    expect(form).toHaveTextContent('= 1 550 ₴');
    await userEvent.type(within(form).getByLabelText('Note'), 'Lunch with Vlad');
    await userEvent.click(within(form).getByRole('button', { name: 'Save expense' }));

    expect(await screen.findByText(/Expense saved\. Wallet:/)).toBeInTheDocument();
    expect(sent).toEqual([
      {
        method: 'POST',
        url: '/api/transactions',
        body: {
          type: 'Expense',
          date: today(),
          accountId: 'cash',
          categoryId: categoryId('Eating out'),
          amount: 1550,
          note: 'Lunch with Vlad',
          notCounted: false,
        },
      },
    ]);
  });

  it('works a sum out on the phone keys, and = only while there is one', async () => {
    setScreenWidth(375);
    const sent = transactionsServer({
      suggestions: {
        ...NONE,
        lastCategories: [
          { type: 'Expense', accountId: 'mono', categoryId: categoryId('Groceries') },
        ],
      },
    });
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.click(within(form).getByLabelText('Amount'));
    const keys = within(form).getByRole('group', { name: 'Amount keys' });
    expect(within(keys).getByRole('button', { name: 'Work out the sum' })).toBeDisabled();
    for (const key of ['1', '2', '0', '0', 'Plus', '3', '5', '0'])
      await userEvent.click(within(keys).getByRole('button', { name: key }));
    expect(within(form).getByLabelText('Amount')).toHaveValue('1 200 + 350');
    await userEvent.click(within(keys).getByRole('button', { name: 'Work out the sum' }));
    expect(within(form).getByLabelText('Amount')).toHaveValue('1 550');
    await userEvent.click(within(keys).getByRole('button', { name: 'Delete the last digit' }));
    await userEvent.click(within(keys).getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(sent.map((item) => (item.body as SaveTransactionRequest).amount)).toEqual([155]);
    });
  });

  it('has the phone keys in a phone’s order, ⌫ above Save (I-027)', async () => {
    setScreenWidth(375);
    transactionsServer();
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.click(within(form).getByLabelText('Amount'));
    const keys = within(form).getByRole('group', { name: 'Amount keys' });
    // Row by row, as Tab goes through them
    expect(
      within(keys)
        .getAllByRole('button')
        .map((key) => key.getAttribute('aria-label') ?? key.textContent),
    ).toEqual([
      '1',
      '2',
      '3',
      'Plus',
      '4',
      '5',
      '6',
      'Minus',
      '7',
      '8',
      '9',
      'Delete the last digit',
      'Point',
      '0',
      'Work out the sum',
      'Save',
    ]);
  });

  it('adds up cents on the phone keys and saves the sum rounded (I-027)', async () => {
    setScreenWidth(375);
    const sent = transactionsServer({
      suggestions: {
        ...NONE,
        lastCategories: [
          { type: 'Expense', accountId: 'mono', categoryId: categoryId('Groceries') },
        ],
      },
    });
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.click(within(form).getByLabelText('Amount'));
    const keys = within(form).getByRole('group', { name: 'Amount keys' });
    for (const key of ['1', '2', 'Point', '3', '0', 'Plus', '4', '5', 'Point', '8', '0'])
      await userEvent.click(within(keys).getByRole('button', { name: key }));
    expect(within(form).getByLabelText('Amount')).toHaveValue('12.30 + 45.80');
    expect(form).toHaveTextContent('= 58 ₴');
    await userEvent.click(within(keys).getByRole('button', { name: 'Work out the sum' }));
    expect(within(form).getByLabelText('Amount')).toHaveValue('58');
    await userEvent.click(within(keys).getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(sent.map((item) => (item.body as SaveTransactionRequest).amount)).toEqual([58]);
    });
  });

  it('says what is missing and saves nothing', async () => {
    const sent = transactionsServer();
    renderApp('/transactions');

    const form = await openForm();
    // No transactions yet: the first account, no category
    expect(within(form).getByRole('button', { name: /^Account:/ })).toHaveTextContent('Mono black');
    await userEvent.click(within(form).getByRole('button', { name: 'Save expense' }));

    expect(within(form).getByText('Select a category.')).toBeInTheDocument();
    expect(within(form).getByLabelText('Amount')).toHaveAttribute('aria-invalid', 'true');
    expect(within(form).getByLabelText('Amount')).toHaveAccessibleDescription('Enter the amount.');
    await userEvent.type(within(form).getByLabelText('Amount'), '300-500');
    await userEvent.click(within(form).getByRole('radio', { name: 'Rent' }));
    await userEvent.click(within(form).getByRole('button', { name: 'Save expense' }));
    expect(within(form).getByLabelText('Amount')).toHaveAccessibleDescription(
      'The sum must be more than zero.',
    );
    expect(within(form).queryByText('Select a category.')).not.toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('saves it once when Enter is pressed again while it is being saved (B-049)', async () => {
    transactionsServer();
    const answer = gate();
    let asked = 0;
    server.use(
      http.post('/api/transactions', async () => {
        asked += 1;
        await answer.opened;
        return new HttpResponse(null, { status: 500 });
      }),
    );
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.click(only(within(pills(form)).getAllByRole('radio')));
    await userEvent.type(within(form).getByLabelText('Amount'), '250{Enter}');
    await waitFor(() => {
      expect(asked).toBe(1);
    });
    await userEvent.type(within(form).getByLabelText('Amount'), '{Enter}');
    await userEvent.type(within(form).getByLabelText('Note'), '{Enter}');
    answer.open();

    // The form stays after the save that failed, and can be saved again
    await waitFor(() => {
      expect(within(form).getByRole('button', { name: 'Save expense' })).toBeEnabled();
    });
    expect(asked).toBe(1);
    await userEvent.type(within(form).getByLabelText('Amount'), '{Enter}');
    await waitFor(() => {
      expect(asked).toBe(2);
    });
  });

  it('saves it once, and closes, when something is typed while it is being saved (B-049)', async () => {
    transactionsServer();
    const answer = gate();
    let asked = 0;
    server.use(
      http.post('/api/transactions', async () => {
        asked += 1;
        await answer.opened;
        return HttpResponse.json({
          transaction: { ...MONTH[0], id: 'new' },
          balances: [{ accountId: 'mono', before: 48_211, after: 47_961 }],
        });
      }),
    );
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.click(only(within(pills(form)).getAllByRole('radio')));
    await userEvent.type(within(form).getByLabelText('Amount'), '250{Enter}');
    await waitFor(() => {
      expect(asked).toBe(1);
    });
    await userEvent.type(within(form).getByLabelText('Note'), 'Bread');
    await userEvent.type(within(form).getByLabelText('Amount'), '{Enter}');
    answer.open();

    await waitFor(() => {
      expect(form).not.toBeInTheDocument();
    });
    expect(asked).toBe(1);
  });

  it('keeps everything typed when the save fails', async () => {
    transactionsServer();
    server.use(http.post('/api/transactions', () => new HttpResponse(null, { status: 500 })));
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.type(within(form).getByLabelText('Amount'), '250');
    await userEvent.click(within(form).getByRole('radio', { name: 'Rent' }));
    await userEvent.click(within(form).getByRole('button', { name: 'Save expense' }));

    expect(await within(form).findByRole('alert')).toHaveTextContent('Couldn’t save.');
    expect(within(form).getByLabelText('Amount')).toHaveValue('250');
    expect(within(form).getByRole('radio', { name: 'Rent' })).toBeChecked();
  });

  it('lets a category picked for the person follow the account, and keeps one picked by hand', async () => {
    transactionsServer({
      suggestions: {
        ...NONE,
        lastCategories: [
          { type: 'Expense', accountId: 'mono', categoryId: categoryId('Groceries') },
          { type: 'Expense', accountId: 'cash', categoryId: categoryId('Eating out') },
        ],
      },
    });
    renderApp('/transactions');

    const form = await openForm();
    expect(within(form).getByRole('radio', { name: 'Groceries' })).toBeChecked();
    await pickAccount(form, 'Wallet');
    expect(within(form).getByRole('radio', { name: 'Eating out' })).toBeChecked();
    await pickAccount(form, 'Privat card');
    expect(within(pills(form)).queryByRole('radio', { checked: true })).not.toBeInTheDocument();

    // Picked by hand: it stays
    await userEvent.click(within(form).getByRole('button', { name: /All categories/ }));
    await userEvent.type(screen.getByLabelText('Search categories'), 'sub');
    const list = screen.getByRole('dialog', { name: 'Category' });
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Spotify', 'Phone', 'Subscriptions']);
    await userEvent.click(within(list).getByRole('button', { name: 'Phone' }));
    await pickAccount(form, 'Wallet');
    expect(within(form).getByRole('radio', { name: 'Phone' })).toBeChecked();
  });

  it('draws the calendar’s weekend like the other days: red is an expense (I-059)', async () => {
    transactionsServer();
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.click(
      within(form).getByRole('button', { name: 'Select a day in the calendar' }),
    );

    const calendar = await screen.findByRole('table');
    expect(within(calendar).getAllByRole('button').length).toBeGreaterThan(27);
    expect(calendar.querySelectorAll('[data-weekend]')).toHaveLength(0);
  });

  it('switches to income with its own categories and keeps the amount', async () => {
    const sent = transactionsServer();
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.type(within(form).getByLabelText('Amount'), '1500');
    await userEvent.click(within(form).getByText('Income'));

    const income = await screen.findByRole('dialog', { name: 'Add income' });
    // The note's example is an income's too (I-059)
    expect(within(income).getByPlaceholderText('October, bonus')).toBeInTheDocument();
    expect(
      within(pills(income))
        .getAllByRole('radio')
        .map((radio) => radio.textContent),
    ).toEqual(['Salary', 'Gifts', 'Other']);
    expect(
      within(income).queryByRole('button', { name: /All categories/ }),
    ).not.toBeInTheDocument();
    await userEvent.click(within(income).getByRole('radio', { name: 'Other' }));
    await userEvent.click(within(income).getByRole('button', { name: 'Save income' }));

    await waitFor(() => {
      expect(sent[0]?.body).toMatchObject({
        type: 'Income',
        amount: 1500,
        categoryId: categoryId('Other', 'Income'),
      });
    });
  });

  it('adds an income to the month’s budget only when asked to (I-049)', async () => {
    const sent = transactionsServer();
    server.use(
      http.get('/api/budget', ({ request }) =>
        HttpResponse.json(plannedMonth(new URL(request.url).searchParams.get('month') ?? '')),
      ),
    );
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.click(within(form).getByText('Income'));
    const income = await screen.findByRole('dialog', { name: 'Add income' });
    await userEvent.type(within(income).getByLabelText('Amount'), '1500');
    await userEvent.click(within(income).getByRole('radio', { name: 'Gifts' }));
    const box = await within(income).findByRole('checkbox', { name: /^Add to November’s budget/ });
    expect(box).not.toBeChecked();
    expect(within(income).getByTestId('to-budget')).toHaveTextContent('(50 000 ₴ → 51 500 ₴)');
    await userEvent.click(box);
    await userEvent.click(within(income).getByRole('button', { name: 'Save income' }));

    await waitFor(() => {
      expect(sent[0]?.body).toMatchObject({ type: 'Income', amount: 1500, addedTo: 'Both' });
    });
  });

  it('saves an income without adding it to the budget by default (I-049)', async () => {
    const sent = transactionsServer();
    server.use(
      http.get('/api/budget', ({ request }) =>
        HttpResponse.json(plannedMonth(new URL(request.url).searchParams.get('month') ?? '')),
      ),
    );
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.click(within(form).getByText('Income'));
    const income = await screen.findByRole('dialog', { name: 'Add income' });
    await userEvent.type(within(income).getByLabelText('Amount'), '1500');
    await userEvent.click(within(income).getByRole('radio', { name: 'Gifts' }));
    expect(await within(income).findByRole('checkbox')).not.toBeChecked();
    await userEvent.click(within(income).getByRole('button', { name: 'Save income' }));

    await waitFor(() => {
      expect(sent[0]?.body).toMatchObject({ type: 'Income', amount: 1500, addedTo: null });
    });
  });

  it('shows an income’s tax in the currency of the account it comes to (B-037)', async () => {
    transactionsServer();
    server.use(
      http.get('/api/taxes', () =>
        HttpResponse.json({ ...TAX_SETTINGS, taxedAccounts: ['mono', 'mono-usd'] }),
      ),
    );
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.click(within(form).getByText('Income'));
    const income = await screen.findByRole('dialog', { name: 'Add income' });
    await pickAccount(income, 'Mono dollars');
    await userEvent.type(within(income).getByLabelText('Amount'), '1330');
    // The figure, then each tax for a screen reader
    expect(await within(income).findByTestId('tax-hint')).toHaveTextContent(
      'Tax 6%: $80Single tax $67, Military levy $13',
    );
    await userEvent.hover(within(income).getByText('$80'));
    const hint = await screen.findByRole('tooltip');
    expect(hint).toHaveTextContent('Single tax 5%$67Military levy 1%$13Tax on this income$80');

    await pickAccount(income, 'Mono black');
    await waitFor(() => {
      expect(within(income).getByTestId('tax-hint')).toHaveTextContent(
        'Tax 6%: 80 ₴Single tax 67 ₴, Military levy 13 ₴',
      );
    });
  });

  describe('paying a tax from the reserve (B-038)', () => {
    /** The quarter of the tests' today holds 9 106 ₴: $200 at the day's rate of 45.53. */
    const taxesServer = () => {
      server.use(
        http.get('/api/taxes', () =>
          HttpResponse.json({
            ...TAX_SETTINGS,
            quarters: TAX_SETTINGS.quarters.slice(0, 1).map((quarter) => ({
              ...quarter,
              quarter: '2026-10-01',
              setAside: 9_106,
              left: 9_106,
              due: [{ date: '2027-02-19', taxes: ['Single tax'] }],
            })),
          }),
        ),
      );
    };

    async function openPayment(account: string, amount: string) {
      const form = await openForm();
      await pickAccount(form, account);
      await userEvent.click(within(pills(form)).getByRole('radio', { name: 'Tax' }));
      await userEvent.type(within(form).getByLabelText('Amount'), amount);
      return within(form).findByTestId('tax-pay');
    }

    it.each([
      ['Mono dollars', '100', '4 553 ₴ stays for the quarter’s other payments.'],
      ['Mono dollars', '200', 'It uses up the quarter’s money and closes it.'],
      ['Mono dollars', '300', '4 553 ₴ more than the tax reserve counts in November’s budget.'],
      ['Mono black', '100', '9 006 ₴ stays for the quarter’s other payments.'],
    ])('counts a payment from %s of %s in hryvnias', async (account, amount, says) => {
      transactionsServer();
      taxesServer();
      renderApp('/transactions');

      const pay = await openPayment(account, amount);
      await waitFor(() => {
        expect(pay).toHaveTextContent(`9 106 ₴ in the tax reserve. ${says}`);
      });
    });

    it('says only what the reserve has when there is no rate', async () => {
      transactionsServer({ rates: { date: null, status: 'Missing', rates: [] } });
      taxesServer();
      const { queryClient } = renderApp('/transactions');

      const pay = await openPayment('Mono dollars', '100');
      await queryAnswered(queryClient, ratesQuery(TODAY).queryKey);
      expect(pay).toHaveTextContent(/9 106 ₴ in the tax reserve\.$/);
    });
  });
  describe('changing a tax payment paid from the reserve (B-039)', () => {
    /** A saved payment, all of it from this quarter's 5 000 ₴; the quarter before has 800 ₴. */
    async function openSaved(paid: number, closed = false) {
      const [quarter] = TAX_SETTINGS.quarters;
      const payment: Transaction = {
        id: 'tax-paid',
        ownerId: OLENA_ID,
        type: 'Expense',
        date: TODAY,
        accountId: 'mono',
        accountName: 'Mono black',
        currency: 'UAH',
        categoryId: TAX_SETTINGS.categoryId,
        categoryName: 'Tax',
        amount: paid,
        note: 'Tax for autumn',
        taxQuarter: '2026-10-01',
      };
      transactionsServer({ latest: [payment] });
      server.use(
        http.get('/api/taxes', () =>
          HttpResponse.json({
            ...TAX_SETTINGS,
            quarters: [
              {
                ...quarter,
                quarter: '2026-10-01',
                setAside: 5_000,
                paid,
                left: closed ? 0 : 5_000 - paid,
                payments: [
                  {
                    transactionId: payment.id,
                    date: TODAY,
                    amount: paid,
                    fromReserve: paid,
                    takenOut: false,
                  },
                ],
                due: [],
                closedOn: closed ? TODAY : null,
                released: closed ? 5_000 - paid : 0,
              },
              { ...quarter, quarter: '2026-07-01', setAside: 800, left: 800, due: [] },
            ],
          }),
        ),
      );
      renderApp('/transactions');
      await userEvent.click(await screen.findByText(/Tax for autumn/));
      const form = await screen.findByRole('dialog', { name: 'Edit expense' });
      return { form, pay: await within(form).findByTestId('tax-pay') };
    }

    it('counts the reserve as before the payment', async () => {
      const { form, pay } = await openSaved(2_000);
      expect(pay).toHaveTextContent(
        '5 000 ₴ in the tax reserve. 3 000 ₴ stays for the quarter’s other payments',
      );

      const amount = within(form).getByLabelText('Amount');
      await userEvent.clear(amount);
      await userEvent.type(amount, '6000');
      expect(pay).toHaveTextContent(
        '5 000 ₴ in the tax reserve. 1 000 ₴ more than the tax reserve',
      );

      // Another quarter has only its own money: this payment took nothing from it
      await userEvent.click(within(pay).getByRole('radio', { name: 'Jul–Sep 2026' }));
      expect(pay).toHaveTextContent('800 ₴ in the tax reserve. 5 200 ₴ more than the tax reserve');
    });

    it('says a payment of the whole reserve uses it up', async () => {
      const { pay } = await openSaved(5_000);
      expect(pay).toHaveTextContent(
        '5 000 ₴ in the tax reserve. It uses up the quarter’s money and closes it.',
      );
    });

    it('doesn’t say what stays in a quarter closed since', async () => {
      const { form, pay } = await openSaved(2_000, true);
      const line = within(pay).getByText(/in the tax reserve\./);
      expect(line).toHaveTextContent(/5 000 ₴ in the tax reserve\.$/);

      const amount = within(form).getByLabelText('Amount');
      await userEvent.clear(amount);
      await userEvent.type(amount, '6000');
      expect(line).toHaveTextContent('1 000 ₴ more than the tax reserve counts');
    });
  });

  it('leaves an expense out of the month’s budget only when asked to, its budget line gone (I-053)', async () => {
    const sent = transactionsServer();
    server.use(
      http.get('/api/budget', ({ request }) =>
        HttpResponse.json(plannedHere(new URL(request.url).searchParams.get('month') ?? '')),
      ),
    );
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.type(within(form).getByLabelText('Amount'), '1500');
    await userEvent.click(within(form).getByRole('radio', { name: 'Rent' }));
    const box = await within(form).findByRole('checkbox', {
      name: 'Don’t count in November’s budget',
    });
    expect(box).not.toBeChecked();
    expect(await within(form).findByTestId('amount-left')).toBeInTheDocument();
    await userEvent.click(box);
    expect(box).toBeChecked();
    expect(within(form).queryByTestId('amount-left')).not.toBeInTheDocument();
    await userEvent.click(within(form).getByRole('button', { name: 'Save expense' }));

    await waitFor(() => {
      expect(sent[0]?.body).toMatchObject({ type: 'Expense', amount: 1500, notCounted: true });
    });
  });

  it('offers no Don’t count box for a month not planned (I-053)', async () => {
    const sent = transactionsServer();
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.type(within(form).getByLabelText('Amount'), '1500');
    await userEvent.click(within(form).getByRole('radio', { name: 'Rent' }));
    await userEvent.click(within(form).getByRole('button', { name: 'Save expense' }));

    await waitFor(() => {
      expect(sent[0]?.body).toMatchObject({ type: 'Expense', amount: 1500, notCounted: false });
    });
    expect(within(form).queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('picks a day of the week strip, but none after today', async () => {
    const sent = transactionsServer();
    renderApp('/transactions');

    const form = await openForm();
    const week = within(form).getByRole('radiogroup', { name: /This week|–/ });
    const days = within(week).getAllByRole('radio');
    expect(days).toHaveLength(7);
    expect(days.find((day) => day.getAttribute('aria-checked') === 'true')).toBeDefined();
    await userEvent.click(within(form).getByRole('button', { name: 'The week before' }));
    const before = within(form).getByRole('radiogroup', { name: /–/ });
    await userEvent.click(only(within(before).getAllByRole('radio')));
    await userEvent.type(within(form).getByLabelText('Amount'), '45');
    await userEvent.click(within(form).getByRole('radio', { name: 'Rent' }));
    await userEvent.click(within(form).getByRole('button', { name: 'Save expense' }));

    await waitFor(() => {
      expect((sent[0]?.body as SaveTransactionRequest).date < addDays(today(), -6)).toBe(true);
    });
  });
});

describe('the Note field’s suggestions (I-017)', () => {
  /** Mono black with Groceries picked: the form can be saved once it has an amount. */
  const PICKED: TransactionSuggestions = {
    ...NONE,
    lastCategories: [{ type: 'Expense', accountId: 'mono', categoryId: categoryId('Groceries') }],
  };

  /** The rows of the list under the Note field, once it shows. */
  async function suggestions() {
    const list = await screen.findByRole('listbox', { name: 'Notes you used before' }, LOADED);
    return within(list)
      .getAllByRole('option')
      .map((option) => option.textContent);
  }

  /**
   * Waits until the API has answered for the notes of `type` that have `text` (after the field's pause): only then
   * does "no list" mean there is none, and not that it hasn't come yet.
   */
  async function notesAnswered(queryClient: QueryClient, type: TransactionType, text: string) {
    await queryAnswered(queryClient, noteSuggestionsQuery(type, text).queryKey);
  }

  it('lists the earlier notes that start with what is typed first; a click picks one and it is saved', async () => {
    const sent = transactionsServer({ suggestions: PICKED });
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.type(within(form).getByLabelText('Amount'), '612');
    const note = within(form).getByLabelText('Note');
    await userEvent.type(note, 'si');
    expect(await suggestions()).toEqual([
      'Silpo',
      'Simcard top-up',
      'Silpo, wine for Friday',
      'Physio session',
      'Kids’ music lesson',
    ]);
    await userEvent.click(screen.getByRole('option', { name: 'Silpo, wine for Friday' }));
    expect(note).toHaveValue('Silpo, wine for Friday');
    expect(note).toHaveFocus();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await userEvent.click(within(form).getByRole('button', { name: 'Save expense' }));

    await waitFor(() => {
      expect(sent.map((item) => (item.body as SaveTransactionRequest).note)).toEqual([
        'Silpo, wine for Friday',
      ]);
    });
  });

  it('ignores case in Ukrainian too and never suggests what is typed already', async () => {
    transactionsServer();
    renderApp('/transactions');

    const form = await openForm();
    const note = within(form).getByLabelText('Note');
    await userEvent.type(note, 'ат');
    expect(await suggestions()).toEqual([
      'АТБ',
      'Батарейки',
      'Квартплата за жовтень',
      'Вата і бинт',
    ]);
    await userEvent.clear(note);
    await userEvent.type(note, 'SILPO');
    await waitFor(async () => {
      expect(await suggestions()).toEqual(['Silpo, wine for Friday']);
    });
    await userEvent.clear(note);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('picks with the arrow keys and Enter; Escape closes the list, not the form; Enter saves what is typed', async () => {
    const sent = transactionsServer({ suggestions: PICKED });
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.type(within(form).getByLabelText('Amount'), '90');
    const note = within(form).getByLabelText('Note');
    await userEvent.type(note, 'si');
    await suggestions();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(note).toHaveValue('Simcard top-up');
    expect(sent).toEqual([]);

    await userEvent.clear(note);
    await userEvent.type(note, 'ta');
    await suggestions();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Add expense' })).toBeInTheDocument();
    // Typing on without picking keeps exactly what was typed
    await userEvent.keyboard('{Enter}');

    await waitFor(() => {
      expect(sent.map((item) => (item.body as SaveTransactionRequest).note)).toEqual(['ta']);
    });
    // Two notes typed and two lists to wait for: about 2 s alone, over 5 s on CI's runner with the whole suite (I-030)
  }, 15_000);

  it('asks for the notes of the form’s type only', async () => {
    transactionsServer();
    const { queryClient } = renderApp('/transactions');

    const form = await openForm();
    await userEvent.click(within(form).getByText('Income'));
    const income = await screen.findByRole('dialog', { name: 'Add income' });
    await userEvent.type(within(income).getByLabelText('Note'), 'si');
    // The fake API has expense notes only
    await notesAnswered(queryClient, 'Income', 'si');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('folds the phone keys away while the note is typed; a tap on the amount brings them back', async () => {
    setScreenWidth(375);
    transactionsServer();
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.click(within(form).getByLabelText('Amount'));
    expect(within(form).getByRole('group', { name: 'Amount keys' })).toBeInTheDocument();
    await userEvent.click(within(form).getByLabelText('Note'));
    expect(within(form).queryByRole('group', { name: 'Amount keys' })).not.toBeInTheDocument();
    expect(within(form).getByRole('button', { name: 'Save expense' })).toBeInTheDocument();
    await userEvent.type(within(form).getByLabelText('Note'), 'si');
    expect(await suggestions()).toHaveLength(5);

    await userEvent.click(within(form).getByLabelText('Amount'));
    expect(within(form).getByRole('group', { name: 'Amount keys' })).toBeInTheDocument();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('on the phone makes room under the form only while earlier notes are listed, no empty gap (B-009)', async () => {
    setScreenWidth(375);
    transactionsServer();
    const { queryClient } = renderApp('/transactions');

    const form = await openForm();
    const room = () => form.querySelector('[data-note-room]');
    const note = within(form).getByLabelText('Note');
    // A note never used before: no list, so no room
    await userEvent.type(note, 'кфс');
    await notesAnswered(queryClient, 'Expense', 'кфс');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(room()).not.toBeInTheDocument();

    await userEvent.clear(note);
    await userEvent.type(note, 'si');
    expect(await suggestions()).toHaveLength(5);
    expect(room()).toBeInTheDocument();

    // Typed on past every earlier note: the list and its room go
    await userEvent.type(note, 'xq');
    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });
    expect(room()).not.toBeInTheDocument();
  });

  it('on the phone makes the room only as high as the list needs, no gap under a short one (B-014)', async () => {
    setScreenWidth(375);
    // jsdom lays nothing out: each row 44 px with the list's 12 px padding, the form's scroll area 400 px
    const rowsOf = (element: HTMLElement) =>
      element.getAttribute('role') === 'listbox'
        ? element.querySelectorAll('[role="option"]').length * 44 + 12
        : 0;
    const scrolls = (element: HTMLElement) =>
      ['auto', 'scroll'].includes(getComputedStyle(element).overflowY);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return rowsOf(this);
    });
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
      return this instanceof HTMLElement && scrolls(this) ? 400 : 0;
    });
    onTestFinished(() => {
      vi.restoreAllMocks();
    });
    transactionsServer();
    renderApp('/transactions');

    const form = await openForm();
    const roomHeight = () => form.querySelector<HTMLElement>('[data-note-room]')?.style.height;
    const note = within(form).getByLabelText('Note');
    // One note (Physio session): room for its one row, its 4 px gap and 8 px above Save, not the whole sheet
    await userEvent.type(note, 'phy');
    expect(await suggestions()).toHaveLength(1);
    await waitFor(() => {
      expect(roomHeight()).toBe(`${String(44 + 12 + 4 + 8)}px`);
    });

    // The most notes: room for all five rows
    await userEvent.clear(note);
    await userEvent.type(note, 's');
    await waitFor(async () => {
      expect(await suggestions()).toHaveLength(5);
    });
    await waitFor(() => {
      expect(roomHeight()).toBe(`${String(5 * 44 + 12 + 4 + 8)}px`);
    });
  });
});

describe('the phone keys (I-028)', () => {
  const keysOf = (form: HTMLElement) => within(form).queryByRole('group', { name: 'Amount keys' });
  const popupsNow = () => (window.history.state as Record<string, unknown> | null)?.pupPopups;
  beforeEach(() => {
    setScreenWidth(375);
  });

  it('start folded, adding and changing, and come up on a tap on the amount', async () => {
    transactionsServer();
    renderApp('/transactions');

    const form = await openForm();
    expect(keysOf(form)).not.toBeInTheDocument();
    expect(within(form).getByRole('button', { name: 'Save expense' })).toBeInTheDocument();
    await userEvent.click(within(form).getByLabelText('Amount'));
    expect(keysOf(form)).toBeInTheDocument();
    await userEvent.click(within(form).getByRole('button', { name: 'Close' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Add expense' })).not.toBeInTheDocument();
    });

    const receipt = screen.getByRole('region', { name: /^Today, / });
    await userEvent.click(only(within(receipt).getAllByRole('button', { name: /Groceries/ })));
    const edit = await screen.findByRole('dialog', { name: 'Edit expense' });
    expect(keysOf(edit)).not.toBeInTheDocument();
    expect(within(edit).getByRole('button', { name: 'Save changes' })).toBeInTheDocument();
  });

  it('fold with Back and keep what was typed; the next Back closes the form', async () => {
    transactionsServer();
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.click(within(form).getByLabelText('Amount'));
    const keys = keysOf(form);
    if (!keys) throw new Error('no keys');
    for (const key of ['4', '5'])
      await userEvent.click(within(keys).getByRole('button', { name: key }));
    expect(popupsNow()).toBe(2);

    window.history.back();
    await waitFor(() => {
      expect(keysOf(form)).not.toBeInTheDocument();
    });
    expect(screen.getByRole('dialog', { name: 'Add expense' })).toBeInTheDocument();
    expect(within(form).getByLabelText('Amount')).toHaveValue('45');
    expect(popupsNow()).toBe(1);

    window.history.back();
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Add expense' })).not.toBeInTheDocument();
    });
    expect(popupsNow()).toBeUndefined();
  });

  it('leave no history step when the form closes with them up', async () => {
    transactionsServer({
      suggestions: {
        ...NONE,
        lastCategories: [
          { type: 'Expense', accountId: 'mono', categoryId: categoryId('Groceries') },
        ],
      },
    });
    renderApp('/transactions');

    let form = await openForm();
    await userEvent.click(within(form).getByLabelText('Amount'));
    expect(popupsNow()).toBe(2);
    await userEvent.click(within(form).getByRole('button', { name: 'Close' }));
    await waitFor(() => {
      expect(popupsNow()).toBeUndefined();
    });

    // Saved with the keys' Save
    form = await openForm();
    await userEvent.click(within(form).getByLabelText('Amount'));
    const keys = keysOf(form);
    if (!keys) throw new Error('no keys');
    await userEvent.click(within(keys).getByRole('button', { name: '7' }));
    await userEvent.click(within(keys).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/Expense saved\./)).toBeInTheDocument();
    await waitFor(() => {
      expect(popupsNow()).toBeUndefined();
    });
  });

  it('stay on the desktop as they are: none', async () => {
    setScreenWidth(1280);
    transactionsServer();
    renderApp('/transactions');

    const form = await openForm();
    await userEvent.click(within(form).getByLabelText('Amount'));
    expect(keysOf(form)).not.toBeInTheDocument();
    expect(within(form).getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  });

  it('bring the amount into sight above them as they come up and on every key, without the exchange’s ring (B-012)', async () => {
    transactionsServer();
    renderApp('/transactions');

    const form = await openForm();
    const amount = within(form).getByLabelText('Amount');
    const display = amount.closest('[data-type]');
    if (!display) throw new Error('no display');
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView');
    const timesOnDisplay = () =>
      scrolled.mock.contexts.filter((element) => element === display).length;
    scrolled.mockClear();
    onTestFinished(() => {
      scrolled.mockRestore();
    });

    await userEvent.click(amount);
    const keys = keysOf(form);
    if (!keys) throw new Error('no keys');
    expect(timesOnDisplay()).toBe(1);
    expect(scrolled).toHaveBeenCalledWith({ block: 'nearest' });
    expect(display).not.toHaveAttribute('data-target');

    await userEvent.click(within(keys).getByRole('button', { name: '7' }));
    expect(timesOnDisplay()).toBe(2);
  });

  it('show the end of a sum wider than the amount: its newest digits (B-021)', async () => {
    transactionsServer();
    renderApp('/transactions');

    const form = await openForm();
    const amount = within(form).getByLabelText<HTMLInputElement>('Amount');
    await userEvent.click(amount);
    const keys = keysOf(form);
    if (!keys) throw new Error('no keys');

    // jsdom has no layout: the input is made 300 px wide with 600 px of text in it
    Object.defineProperty(amount, 'clientWidth', { configurable: true, value: 300 });
    Object.defineProperty(amount, 'scrollWidth', { configurable: true, value: 600 });
    amount.scrollLeft = 0;

    await userEvent.click(within(keys).getByRole('button', { name: '7' }));
    expect(amount.scrollLeft).toBe(600);

    amount.scrollLeft = 0;
    await userEvent.click(within(keys).getByRole('button', { name: 'Plus' }));
    expect(amount.scrollLeft).toBe(600);
  });
});

describe('the phone’s form while its data loads (I-029)', () => {
  /** The suggestions, the last of the form's data, arrive only when the returned function is called. */
  function heldSuggestions() {
    const gate = { open: (): void => undefined };
    const held = new Promise<void>((done) => {
      gate.open = done;
    });
    const release = () => {
      gate.open();
    };
    server.use(
      http.get('/api/transactions/suggestions', async () => {
        await held;
        return HttpResponse.json(NONE);
      }),
    );
    return release;
  }
  // As openForm: the sidebar's button, or on the phone the floating + and its Expense (I-030, I-055)
  const openLoading = async () => {
    if (window.matchMedia(DESKTOP_QUERY).matches) {
      await userEvent.click(
        only(await screen.findAllByRole('button', { name: 'Add transaction' }, LOADED)),
      );
    } else {
      await userEvent.click(
        await screen.findByRole('button', { name: 'Add a transaction' }, LOADED),
      );
      await userEvent.click(screen.getByRole('button', { name: 'Add expense' }));
    }
    const sheet = await screen.findByRole('dialog', { name: 'Add expense' });
    return { sheet, placeholder: await within(sheet).findByRole('status', { name: /Loading/ }) };
  };

  it('is as tall as the form was last time, with the places of the type switch and Save, so the sheet doesn’t jump', async () => {
    setScreenWidth(375);
    localStorage.setItem(FORM_HEIGHT_KEY, JSON.stringify({ Expense: 596 }));
    transactionsServer();
    const release = heldSuggestions();
    renderApp('/transactions');

    const { sheet, placeholder } = await openLoading();
    expect(placeholder).toHaveStyle({ height: '596px' });
    expect(placeholder).toHaveAttribute('data-shaped');
    // The switch's place in the title row and Save's under the fields
    expect(sheet.querySelector('[data-sheet-footer]')).toBeInTheDocument();
    expect(within(sheet).queryByRole('heading', { name: 'Add expense' })).toBeInTheDocument();

    release();
    expect(await within(sheet).findByRole('button', { name: 'Save expense' })).toBeInTheDocument();
    expect(within(sheet).queryByRole('status', { name: /Loading/ })).not.toBeInTheDocument();
  });

  it('is the short placeholder before the form was ever open on this device', async () => {
    setScreenWidth(375);
    transactionsServer();
    const release = heldSuggestions();
    renderApp('/transactions');

    const { sheet, placeholder } = await openLoading();
    expect(placeholder).not.toHaveAttribute('data-shaped');
    expect(placeholder.style.height).toBe('');
    expect(sheet.querySelector('[data-sheet-footer]')).not.toBeInTheDocument();
    release();
    await within(sheet).findByRole('button', { name: 'Save expense' });
  });

  it('stays as it was on the desktop, whatever the phone remembered', async () => {
    localStorage.setItem(FORM_HEIGHT_KEY, JSON.stringify({ Expense: 596 }));
    transactionsServer();
    const release = heldSuggestions();
    renderApp('/transactions');

    const { placeholder } = await openLoading();
    expect(placeholder).not.toHaveAttribute('data-shaped');
    release();
  });

  it('remembers the fields’ height once the form is shown on the phone', async () => {
    setScreenWidth(375);
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(544);
    transactionsServer();
    renderApp('/transactions');

    await openForm();
    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem(FORM_HEIGHT_KEY) ?? '{}')).toEqual({ Expense: 544 });
    });
    height.mockRestore();
  });
});

describe('changing a transaction', () => {
  it('opens from the list, saves the change and deletes after asking', async () => {
    const sent = transactionsServer();
    renderApp('/transactions');

    // On today's receipt: the desktop's Where it went has a Groceries line too
    const receipt = await screen.findByRole('region', { name: /^Today, / }, LOADED);
    await userEvent.click(within(receipt).getByRole('button', { name: /Groceries/ }));
    let form = await screen.findByRole('dialog', { name: 'Edit expense' });
    expect(within(form).getByLabelText('Amount')).toHaveValue('612');
    expect(within(form).getByRole('radio', { name: 'Groceries' })).toBeChecked();
    expect(within(form).queryByRole('radiogroup', { name: 'Type' })).not.toBeInTheDocument();
    await userEvent.clear(within(form).getByLabelText('Amount'));
    await userEvent.type(within(form).getByLabelText('Amount'), '640');
    await userEvent.click(within(form).getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText(/Changes saved\. Mono black:/)).toBeInTheDocument();

    await userEvent.click(
      within(screen.getByRole('region', { name: /^Today, / })).getByRole('button', {
        name: /Groceries/,
      }),
    );
    form = await screen.findByRole('dialog', { name: 'Edit expense' });
    await userEvent.click(within(form).getByRole('button', { name: 'Delete this expense' }));
    const ask = await screen.findByRole('dialog', { name: 'Delete this expense?' });
    expect(ask).toHaveTextContent('−612 ₴Groceries, Mono black');
    expect(ask).toHaveTextContent('Mono black goes back to 48 823 ₴. This can’t be undone.');
    await userEvent.click(within(ask).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText(/Deleted\. Mono black:/)).toBeInTheDocument();

    expect(sent.map((item) => `${item.method} ${item.url}`)).toEqual([
      'PUT /api/transactions/t1',
      'DELETE /api/transactions/t1',
    ]);
    expect(sent[0]?.body).toMatchObject({ amount: 640, note: 'Silpo', date: today() });
  });

  it('marks an expense left out of the budget, and its form opens with the box ticked (I-053)', async () => {
    const [first, ...rest] = LATEST;
    if (!first) throw new Error('The test data has no transactions');
    const sent = transactionsServer({ latest: [{ ...first, notCounted: true }, ...rest] });
    server.use(
      http.get('/api/budget', ({ request }) =>
        HttpResponse.json(plannedHere(new URL(request.url).searchParams.get('month') ?? '')),
      ),
    );
    renderApp('/transactions');

    const receipt = await screen.findByRole('region', { name: /^Today, / }, LOADED);
    const row = within(receipt).getByRole('button', { name: /Groceries/ });
    expect(within(row).getByRole('img', { name: 'Not counted in the budget' })).toBeInTheDocument();
    await userEvent.click(row);
    const form = await screen.findByRole('dialog', { name: 'Edit expense' });
    const box = await within(form).findByRole('checkbox', {
      name: 'Don’t count in November’s budget',
    });
    expect(box).toBeChecked();
    expect(within(form).queryByTestId('amount-left')).not.toBeInTheDocument();
    await userEvent.click(box);
    await userEvent.click(within(form).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(sent[0]?.body).toMatchObject({ amount: 612, notCounted: false });
    });
  });
});

/** The last transfer: dollars sold into Mono black. */
const LAST_EXCHANGE: TransactionSuggestions = {
  ...NONE,
  lastAccounts: [{ type: 'Transfer', accountId: 'mono-usd' }],
  lastTransfer: { fromAccountId: 'mono-usd', toAccountId: 'mono' },
};

/** Opens the form and switches it to Transfer. */
async function openTransfer() {
  const form = await openForm();
  await userEvent.click(within(form).getByText('Transfer'));
  return screen.findByRole('dialog', { name: 'Add transfer' });
}

describe('transfers', () => {
  it('moves money between two accounts in one currency: one amount, no category', async () => {
    const sent = transactionsServer({
      suggestions: { ...NONE, lastTransfer: { fromAccountId: 'mono', toAccountId: 'cash' } },
    });
    renderApp('/transactions');

    const form = await openTransfer();
    expect(within(form).getByRole('button', { name: /^From/ })).toHaveTextContent('Mono black');
    expect(within(form).getByRole('button', { name: /^To/ })).toHaveTextContent('Wallet');
    expect(within(form).queryByRole('radiogroup', { name: 'Category' })).not.toBeInTheDocument();
    expect(within(form).queryByLabelText(/^To Wallet/)).not.toBeInTheDocument();

    // The To list leaves out the From account
    await userEvent.click(within(form).getByRole('button', { name: /^To/ }));
    const list = await screen.findByRole('dialog', { name: 'To' });
    expect(within(list).queryByRole('button', { name: /^Mono black/ })).not.toBeInTheDocument();
    await userEvent.click(within(list).getByRole('button', { name: /^Privat card/ }));

    await userEvent.type(within(form).getByLabelText('Amount'), '2000');
    await userEvent.type(within(form).getByLabelText('Note'), 'Savings');
    await userEvent.click(within(form).getByRole('button', { name: 'Save transfer' }));

    expect(await screen.findByText('Transfer saved.')).toBeInTheDocument();
    expect(screen.getByText(/Mono black.*Privat card/)).toBeInTheDocument();
    expect(sent.map((item) => item.body)).toEqual([
      {
        type: 'Transfer',
        date: today(),
        accountId: 'mono',
        categoryId: null,
        amount: 2000,
        note: 'Savings',
        notCounted: false,
        toAccountId: 'privat',
        toAmount: null,
      },
    ]);
  });

  it('opens straight on a transfer from the phone’s ⇄, with the last transfer’s accounts (I-030)', async () => {
    setScreenWidth(375);
    transactionsServer({
      suggestions: { ...NONE, lastTransfer: { fromAccountId: 'mono', toAccountId: 'cash' } },
    });
    renderApp('/transactions');

    await userEvent.click(await screen.findByRole('button', { name: 'Add a transaction' }, LOADED));
    await userEvent.click(screen.getByRole('button', { name: 'Add transfer' }));
    const form = await screen.findByRole('dialog', { name: 'Add transfer' });
    expect(await within(form).findByRole('button', { name: /^From/ })).toHaveTextContent(
      'Mono black',
    );
    expect(within(form).getByRole('button', { name: /^To/ })).toHaveTextContent('Wallet');
    expect(within(form).queryByRole('radiogroup', { name: 'Category' })).not.toBeInTheDocument();
  });

  it('suggests an exchange’s second amount at the NBU rate, takes the bank’s own and goes back', async () => {
    const sent = transactionsServer({ suggestions: LAST_EXCHANGE });
    renderApp('/transactions');

    const form = await openTransfer();
    expect(within(form).getByRole('button', { name: /^From/ })).toHaveTextContent('Mono dollars');
    expect(within(form).getByRole('button', { name: /^To/ })).toHaveTextContent('Mono black');
    await userEvent.type(within(form).getByLabelText('From Mono dollars'), '100');
    const to = within(form).getByLabelText('To Mono black');
    await waitFor(() => {
      expect(to).toHaveValue('4 553');
    });
    expect(form).toHaveTextContent(
      /At the NBU rate of .*: \$1 = 45\.53 ₴\. Change it to what the bank gave you\./,
    );

    await userEvent.clear(to);
    await userEvent.type(to, '4490');
    expect(form).toHaveTextContent('Your rate: $1 = 44.90 ₴. NBU: $1 = 45.53 ₴.');
    await userEvent.click(within(form).getByRole('button', { name: 'Use the NBU rate' }));
    expect(to).toHaveValue('4 553');
    await userEvent.clear(to);
    await userEvent.type(to, '4490');
    await userEvent.click(within(form).getByRole('button', { name: 'Save transfer' }));

    expect(await screen.findByText('Exchange saved.')).toBeInTheDocument();
    expect(sent.map((item) => item.body)).toEqual([
      expect.objectContaining({
        accountId: 'mono-usd',
        amount: 100,
        toAccountId: 'mono',
        toAmount: 4490,
      }),
    ]);
  });

  it('swaps From and To with their amounts', async () => {
    transactionsServer({ suggestions: LAST_EXCHANGE });
    renderApp('/transactions');

    const form = await openTransfer();
    await userEvent.type(within(form).getByLabelText('From Mono dollars'), '100');
    await userEvent.clear(within(form).getByLabelText('To Mono black'));
    await userEvent.type(within(form).getByLabelText('To Mono black'), '4490');
    await userEvent.click(within(form).getByRole('button', { name: 'Swap From and To' }));

    expect(within(form).getByRole('button', { name: /^From/ })).toHaveTextContent('Mono black');
    expect(within(form).getByLabelText('From Mono black')).toHaveValue('4 490');
    expect(within(form).getByLabelText('To Mono dollars')).toHaveValue('100');
    // Buying dollars reads the same way as selling them
    expect(form).toHaveTextContent('Your rate: $1 = 44.90 ₴.');
  });

  it('asks for the second amount when the NBU has no rate', async () => {
    const sent = transactionsServer({
      suggestions: LAST_EXCHANGE,
      rates: { date: null, status: 'Missing', rates: [] },
    });
    renderApp('/transactions');

    const form = await openTransfer();
    await userEvent.type(within(form).getByLabelText('From Mono dollars'), '100');
    expect(
      await within(form).findByText(
        'No NBU rate for this day right now. Type how much Mono black got.',
      ),
    ).toBeInTheDocument();
    expect(within(form).getByLabelText('To Mono black')).toHaveValue('');
    await userEvent.click(within(form).getByRole('button', { name: 'Save transfer' }));
    expect(within(form).getByLabelText('To Mono black')).toHaveAccessibleDescription(
      'Enter how much Mono black got.',
    );
    expect(sent).toEqual([]);
  });

  it('says an earlier rate is an earlier one', async () => {
    transactionsServer({
      suggestions: LAST_EXCHANGE,
      rates: { ...RATES, date: '2026-10-30', status: 'NotPublished' },
    });
    renderApp('/transactions');

    const form = await openTransfer();
    await waitFor(() => {
      expect(form).toHaveTextContent(
        /isn’t out yet\. At the rate of 30 Oct 2026: \$1 = 45\.53 ₴\./,
      );
    });
  });

  it('moves the phone keys to the To amount, the first key replacing the suggestion', async () => {
    setScreenWidth(375);
    const sent = transactionsServer({ suggestions: LAST_EXCHANGE });
    renderApp('/transactions');

    const form = await openTransfer();
    await userEvent.click(within(form).getByLabelText('From Mono dollars'));
    const keys = within(form).getByRole('group', { name: 'Amount keys' });
    for (const key of ['1', '0', '0'])
      await userEvent.click(within(keys).getByRole('button', { name: key }));
    await waitFor(() => {
      expect(within(form).getByLabelText('To Mono black')).toHaveValue('4 553');
    });
    await userEvent.click(within(form).getByLabelText('To Mono black'));
    for (const key of ['4', '4', '9', '0'])
      await userEvent.click(within(keys).getByRole('button', { name: key }));
    expect(within(form).getByLabelText('To Mono black')).toHaveValue('4 490');
    expect(within(form).getByLabelText('From Mono dollars')).toHaveValue('100');
    await userEvent.click(within(keys).getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(sent.map((item) => (item.body as SaveTransactionRequest).toAmount)).toEqual([4490]);
    });
  });

  it('lists transfers and exchanges, and asks before deleting what both balances go back to', async () => {
    const exchange: Transaction = {
      id: 't9',
      ownerId: OLENA_ID,
      type: 'Transfer',
      date: today(),
      accountId: 'mono-usd',
      accountName: 'Mono dollars',
      currency: 'USD',
      categoryId: null,
      categoryName: null,
      amount: 100,
      note: null,
      toAccountId: 'mono',
      toAccountName: 'Mono black',
      toCurrency: 'UAH',
      toAmount: 4490,
    };
    const transfer: Transaction = {
      ...exchange,
      id: 't10',
      accountId: 'mono',
      accountName: 'Mono black',
      currency: 'UAH',
      amount: 2000,
      note: 'Cash for the market',
      toAccountId: 'cash',
      toAccountName: 'Wallet',
      toCurrency: 'UAH',
      toAmount: 2000,
    };
    transactionsServer({ latest: [exchange, transfer] });
    renderApp('/transactions');

    const exchangeRow = await screen.findByRole('button', { name: /^Exchange/ }, LOADED);
    expect(exchangeRow).toHaveTextContent('Exchange$100');
    expect(exchangeRow).toHaveTextContent('Mono dollarsMono black');
    expect(exchangeRow).toHaveTextContent('4 490 ₴');
    expect(screen.getByRole('button', { name: /^Transfer/ })).toHaveTextContent(
      'Transfer2 000 ₴Mono blackWallet, Cash for the market',
    );

    await userEvent.click(exchangeRow);
    const form = await screen.findByRole('dialog', { name: 'Edit exchange' });
    expect(within(form).getByLabelText('To Mono black')).toHaveValue('4 490');
    await userEvent.click(within(form).getByRole('button', { name: 'Delete this exchange' }));
    const ask = await screen.findByRole('dialog', { name: 'Delete this exchange?' });
    expect(ask).toHaveTextContent('Exchange from Mono dollars to Mono black');
    expect(ask).toHaveTextContent(
      'Mono dollars goes back to $1 340, Mono black to 43 721 ₴. This can’t be undone.',
    );
  });
});

describe('the Accounts page', () => {
  it('adds a transaction from an account’s card with that account, for either type', async () => {
    transactionsServer({
      suggestions: { ...NONE, lastAccounts: [{ type: 'Expense', accountId: 'mono' }] },
    });
    renderApp('/accounts');

    await userEvent.click(
      await screen.findByRole('button', { name: 'Add a transaction from Privat card' }, LOADED),
    );
    const form = await screen.findByRole('dialog', { name: 'Add expense' });
    expect(await within(form).findByRole('button', { name: /^Account:/ })).toHaveTextContent(
      'Privat card',
    );
    await userEvent.click(within(form).getByText('Income'));
    expect(
      within(await screen.findByRole('dialog', { name: 'Add income' })).getByRole('button', {
        name: /^Account:/,
      }),
    ).toHaveTextContent('Privat card');
  });

  it('lets an account with transactions only be archived, in its own currency', async () => {
    const withTransactions: AccountsOverview = {
      ...OVERVIEW,
      accounts: OVERVIEW.accounts.map((account) =>
        account.id === 'mono' ? { ...account, transactionCount: 37 } : account,
      ),
    };
    transactionsServer({ overview: withTransactions });
    renderApp('/accounts');

    await userEvent.click(await screen.findByRole('button', { name: /^Mono black/ }, LOADED));
    const form = await screen.findByRole('dialog', { name: 'Edit Mono black' });
    expect(within(form).getByRole('button', { name: 'Currency' })).toBeDisabled();
    const remove = within(form).getByRole('button', { name: 'Delete' });
    expect(remove).toBeDisabled();
    expect(remove).toHaveAccessibleDescription(
      'It has 37 transactions, so it can only be archived. Only an account without transactions can be deleted.',
    );
  });
});
