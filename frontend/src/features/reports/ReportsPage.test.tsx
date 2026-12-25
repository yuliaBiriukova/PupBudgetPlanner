import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import dayjs from 'dayjs';
import { http, HttpResponse } from 'msw/http';
import { beforeEach, describe, expect, it } from 'vitest';
import { LOADED, renderApp } from '../../test/render';
import { setScreenWidth } from '../../test/screen';
import { server } from '../../test/server';
import { OVERVIEW } from '../accounts/accountsTestData';
import { today } from '../transactions/days';
import {
  emptyYearReport,
  fakeMonthReport,
  fakeYearReport,
  importedMonths,
  reportCategoryId,
} from './reportsTestData';

const thisYear = dayjs(today()).year();
const thisMonth = today().slice(0, 7);
/** A person whose first entry is this month: the months before it are folded (none in January). */
const startedThisMonth = (year: number, now: string, rate: number) =>
  fakeYearReport(year, now, rate, `${thisMonth}-01`);
const january = dayjs(today()).month() === 0;

/** What the page asked the API for, in order. */
let asked: string[] = [];

function useReports(
  year: (
    year: number,
    now: string,
    rate: number,
  ) => ReturnType<typeof fakeYearReport> = fakeYearReport,
) {
  asked = [];
  server.use(
    http.get('/api/reports/year', ({ request }) => {
      const query = new URL(request.url).searchParams;
      asked.push(`year ${query.toString()}`);
      return HttpResponse.json(
        year(Number(query.get('year')), today(), query.get('currency') === 'USD' ? 42 : 1),
      );
    }),
    http.get('/api/reports/month', ({ request }) => {
      const query = new URL(request.url).searchParams;
      asked.push(`month ${query.toString()}`);
      return HttpResponse.json(fakeMonthReport(query.get('month') ?? '', today()));
    }),
    http.get('/api/accounts', () => HttpResponse.json(OVERVIEW)),
    http.get('/api/settings', () =>
      HttpResponse.json({
        displayName: 'Olena',
        email: 'olena@example.com',
        reportCurrency: 'UAH',
      }),
    ),
  );
}

describe('Reports on the phone', () => {
  beforeEach(() => {
    useReports();
  });

  it('shows the year as months that open their month', async () => {
    const user = userEvent.setup();
    renderApp('/reports');

    const months = await screen.findByRole('list', { name: 'Months' }, LOADED);
    expect(screen.getByRole('heading', { name: 'Where the year went' })).toBeInTheDocument();
    // Categories with nothing in the year aren't shown
    expect(screen.queryByText('Sport')).not.toBeInTheDocument();

    const now = within(months).getByText('now').closest('button');
    if (!now) throw new Error('No row for this month');
    await user.click(now);

    expect(await screen.findByText(dayjs(today()).format('MMMM YYYY'))).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'The month' })).toBeInTheDocument();
    expect(asked).toContain(`month month=${thisMonth}`);
  });

  it('opens a category’s transactions from the month', async () => {
    // October of last year: always a past month of the test data, with Rent in it. Last month wasn't: Rent is 0 in
    // July and November, so the test failed every August and December (B-030)
    const october = `${String(thisYear - 1)}-10`;
    renderApp(`/reports?month=${october}`);

    const home = await screen.findByRole('region', { name: 'Home expenses' }, LOADED);
    const rent = within(home).getByRole('link', { name: /^Rent/ });
    expect(rent).toHaveAttribute(
      'href',
      `/transactions?month=${october}&category=${reportCategoryId(1, 0)}`,
    );
  });

  it('shows no balance for a month before the first account, and none for its year', async () => {
    server.use(
      http.get('/api/reports/month', () =>
        HttpResponse.json(importedMonths(fakeMonthReport(thisMonth), 1)),
      ),
      http.get('/api/reports/year', () =>
        HttpResponse.json(importedMonths(fakeYearReport(thisYear), 12)),
      ),
    );
    const { unmount } = renderApp(`/reports?month=${thisMonth}`);
    const month = await screen.findByRole('region', { name: 'The month' }, LOADED);
    expect(within(month).getByText('Income')).toBeInTheDocument();
    expect(within(month).queryByText(/Balance|Other changes/)).not.toBeInTheDocument();
    unmount();

    renderApp('/reports');
    const year = await screen.findByRole('region', { name: 'The year so far' }, LOADED);
    expect(within(year).getByText('Spent')).toBeInTheDocument();
    expect(within(year).queryByText(/accounts/)).not.toBeInTheDocument();
  });

  it('steps back over the years with data only', async () => {
    const user = userEvent.setup();
    renderApp('/reports');

    await screen.findByRole('list', { name: 'Months' }, LOADED);
    expect(screen.getByRole('button', { name: 'Next year' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Previous year' }));

    expect(await screen.findByText(String(thisYear - 1))).toBeInTheDocument();
    // The test data starts in January of last year
    expect(await screen.findByRole('button', { name: 'Previous year' })).toBeDisabled();
    expect(asked).toContain(`year year=${String(thisYear - 1)}`);
  });

  it('shows the report in another currency for this visit', async () => {
    const user = userEvent.setup();
    renderApp('/reports');

    await user.click(await screen.findByRole('button', { name: /^Report currency: UAH/ }, LOADED));
    const sheet = await screen.findByRole('dialog', { name: 'Report currency' });
    await user.click(await within(sheet).findByRole('button', { name: /^USD/ }));

    expect(
      await screen.findByRole('button', { name: /^Report currency: USD/ }, LOADED),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(asked).toContain(`year year=${String(thisYear)}&currency=USD`);
    });
  });

  it.skipIf(january)('shows the months before the first entry as one row', async () => {
    useReports(startedThisMonth);
    renderApp('/reports');

    const months = await screen.findByRole('list', { name: 'Months' }, LOADED);
    const before = dayjs(today()).subtract(1, 'month').format('MMMM');
    expect(within(months).getByText(new RegExp(`^January( – ${before})?$`))).toBeInTheDocument();
    expect(within(months).getByText('Before your first entry')).toBeInTheDocument();
    expect(within(months).queryByText('Jan')).not.toBeInTheDocument();
  });

  it('says there is nothing yet to a person who added nothing', async () => {
    useReports(emptyYearReport);
    renderApp('/reports');

    expect(
      await screen.findByRole('heading', { name: 'Nothing to report yet' }, LOADED),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous year' })).toBeDisabled();
  });

  it('offers to try again when the report doesn’t load', async () => {
    server.use(http.get('/api/reports/year', () => new HttpResponse(null, { status: 500 })));
    renderApp('/reports');

    expect(await screen.findByRole('alert', {}, LOADED)).toHaveTextContent(
      'Couldn’t load the report. Check the connection and try again.',
    );
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('Reports on the desktop', () => {
  beforeEach(() => {
    setScreenWidth(1280);
    useReports();
  });

  it('shows the year as a table whose groups unfold, a category’s amount opening its transactions', async () => {
    const user = userEvent.setup();
    renderApp('/reports');

    const table = await screen.findByRole('table', {}, LOADED);
    expect(
      within(table).getByRole('columnheader', { name: /^Avg ?÷ \d+ months?$/ }),
    ).toBeInTheDocument();
    expect(within(table).queryByRole('rowheader', { name: 'Groceries' })).not.toBeInTheDocument();

    await user.click(within(table).getByRole('button', { name: 'Daily living' }));

    const groceries = within(table).getByRole('rowheader', { name: 'Groceries' }).closest('tr');
    if (!groceries) throw new Error('No Groceries row');
    const links = within(groceries).getAllByRole('link');
    expect(links.at(-1)).toHaveAttribute(
      'href',
      `/transactions?year=${String(thisYear)}&category=${reportCategoryId(2, 0)}`,
    );
  });

  it.skipIf(january)('folds the months before the first entry into one column', async () => {
    const user = userEvent.setup();
    useReports(startedThisMonth);
    renderApp('/reports');

    const table = await screen.findByRole('table', {}, LOADED);
    expect(within(table).queryByRole('button', { name: /^Jan\s*, open the month/ })).toBeNull();
    const folded = within(table).getByRole('button', { name: /before your first entry/ });
    await user.click(folded);

    expect(
      within(table).getByRole('button', { name: /^Jan\s*, open the month/ }),
    ).toBeInTheDocument();
    await user.click(within(table).getByRole('button', { name: /^Fold Jan/ }));
    expect(within(table).queryByRole('button', { name: /^Jan\s*, open the month/ })).toBeNull();
  });

  it('leaves the balance empty before the first account', async () => {
    useReports((year, now, rate) => importedMonths(fakeYearReport(year, now, rate), 12));
    renderApp('/reports');

    const table = await screen.findByRole('table', {}, LOADED);
    const row = (name: RegExp) => within(table).getByRole('rowheader', { name }).closest('tr');
    expect(row(/^Net$/)).toHaveTextContent(/\d/);
    expect(row(/^Other changes/)).not.toHaveTextContent(/\d/);
    expect(row(/^Balance at month end$/)).toHaveTextContent(/^Balance at month end$/);
  });

  it('says what other changes are, to the keyboard too', async () => {
    renderApp('/reports');
    const info = await screen.findByRole('button', { name: 'What other changes are' }, LOADED);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    act(() => {
      info.focus();
    });
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'What changes the balance besides income and expenses: the rates, exchanges and new accounts.',
    );
    expect(info).toHaveAccessibleDescription(/An imported month doesn’t change the balance/);
  });

  it('opens a month from its heading', async () => {
    const user = userEvent.setup();
    renderApp('/reports');

    const table = await screen.findByRole('table', {}, LOADED);
    // In January it is this month, and its heading says so: "Jan now" (B-030)
    await user.click(within(table).getByRole('button', { name: /^Jan(now)?, open the month/ }));

    expect(await screen.findByText(`January ${String(thisYear)}`)).toBeInTheDocument();
    expect(asked).toContain(`month month=${String(thisYear)}-01`);
  });
});
