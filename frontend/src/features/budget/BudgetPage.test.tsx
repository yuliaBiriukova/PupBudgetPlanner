import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { gate, LOADED, renderApp } from '../../test/render';
import { setScreenWidth } from '../../test/screen';
import { server } from '../../test/server';
import { monthName, shiftMonth, thisMonth } from './budget';
import {
  monthInDollars,
  monthWithLongLists,
  monthWithNothingInGroups,
  monthWithRentInDollars,
  monthWithSpendingOutsideThePlan,
  notPlannedMonth,
  plannedMonth,
} from './budgetTestData';
import { formatMoney } from '../../shared/format/money';
import { OVERVIEW } from '../accounts/accountsTestData';
import { JARS, OVERVIEW_WITH_JARS } from '../jars/jarsTestData';
import { TAXES_JAR } from '../taxes/taxesTestData';

/** An amount as the page reads to a test: the no-break spaces as plain ones. */
const shown = (value: number, currency: string) =>
  formatMoney(value, currency).replace(/\u00a0/g, ' ');

const month = thisMonth();
const last = shiftMonth(month, -1);

/** The API answers `month` with `answer`, and keeps what the page sends. */
function useBudget(answer: (month: string) => ReturnType<typeof plannedMonth>) {
  const sent: { url: string; body: unknown }[] = [];
  server.use(
    http.get('/api/budget', ({ request }) =>
      HttpResponse.json(answer(new URL(request.url).searchParams.get('month') ?? '')),
    ),
    http.put('/api/budget/*', async ({ request }) => {
      sent.push({ url: new URL(request.url).pathname, body: await request.json() });
      return new HttpResponse(null, { status: 204 });
    }),
    http.post('/api/budget/start', async ({ request }) => {
      sent.push({ url: '/api/budget/start', body: await request.json() });
      return new HttpResponse(null, { status: 204 });
    }),
    http.delete('/api/budget', ({ request }) => {
      const url = new URL(request.url);
      sent.push({ url: `DELETE ${url.pathname}${url.search}`, body: null });
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return sent;
}

describe('the Budget page', () => {
  it('takes the month’s jar money out of what’s left, and says how much went into jars (I-043)', async () => {
    // 50 000 planned, 31 482 spent, 25 000 put into jars: 6 482 over
    useBudget((asked) => ({
      ...plannedMonth(asked),
      saved: { ...plannedMonth(asked).saved, intoJars: 25_000 },
    }));
    renderApp('/budget');

    const left = await screen.findByTestId('month-left', {}, LOADED);
    expect(left).toHaveTextContent('6 482 ₴');
    const slip = screen.getByRole('region', { name: 'The month' });
    expect(slip).toHaveTextContent('Over the 50 000 ₴6 482 ₴Spent31 482 ₴25 000 ₴ into jars');
    expect(within(slip).getByTestId('month-into-jars')).toHaveTextContent('25 000 ₴ into jars');
    // The slip's bar is the plan's (I-051): money put into jars by hand isn't in it
    expect(within(slip).getByRole('img', { name: /^Of the 50.000.₴ budget/ })).toHaveAccessibleName(
      /^Of the 50.000.₴ budget: 31.482.₴ spent in the plan, 0.₴ spent beyond the plan, 16.018.₴ still to spend, 2.500.₴ free\.$/,
    );
  });

  it('shows what’s left of the month, each group and category, every group open', async () => {
    useBudget(plannedMonth);
    renderApp('/budget');

    expect(await screen.findByTestId('month-left', {}, LOADED)).toHaveTextContent('18 518 ₴');
    // On the slip, as Transactions' (owner's review of PR #115): the month, what's left and spent
    const slip = screen.getByRole('region', { name: 'The month' });
    expect(within(slip).getByRole('heading', { level: 1 })).toHaveTextContent(month.slice(0, 4));
    expect(slip).toHaveTextContent('Spent31 482 ₴');
    // I-051: the bar's key, what's free at its end; Eating out's 607 over is within Daily living's budget
    const key = within(slip).getByRole('list', { name: 'Where the budget goes' });
    const items = within(key).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('Spent in the plan 31 482 ₴');
    expect(items[1]).toHaveTextContent('Still to spend 16 018 ₴');
    expect(items[2]).toHaveTextContent('Free 2 500 ₴');
    expect(items[2]).toBe(within(slip).getByTestId('month-free'));
    // No "X days to go" any more (owner, 2026-12-13)
    expect(slip).not.toHaveTextContent('days to go');
    expect(within(slip).getByRole('button', { name: 'Change budget' })).toBeInTheDocument();
    // I-044: the income against the budget, under the bar; 52 000 came in of the 50 000 expected
    expect(within(slip).getByTestId('month-income')).toHaveTextContent(
      'Income 52 000 ₴, 2 000 ₴ more than planned',
    );
    const daily = screen.getByRole('region', { name: 'Daily living' });
    expect(within(daily).getByRole('button', { name: /^Eating out/ })).toHaveTextContent(
      '607 ₴ over',
    );
    // The group's head is a line like a category's (owner's review of PR #115)
    expect(within(daily).getByRole('button', { name: /^Daily living/ })).toHaveTextContent(
      '12 286 ₴ of 22 000 ₴',
    );
    // Only the categories with a budget are listed; Clothing (spent, no budget) comes in with +
    expect(
      within(daily)
        .getAllByTestId('budget-row')
        .map((row) => row.textContent),
    ).toEqual([
      expect.stringContaining('Food'),
      expect.stringContaining('Eating out'),
      expect.stringContaining('Transportation'),
    ]);
    expect(
      within(daily).getByRole('button', { name: 'Budget for another Daily living category' }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Subscriptions' })).getByText(
        'its categories’ budgets',
      ),
    ).toBeInTheDocument();
    // No accordions: a group with nothing planned or spent is open too, after the others
    const health = screen.getByRole('region', { name: 'Health' });
    expect(within(health).getByRole('button', { name: /^Health/ })).toHaveTextContent('No budget');
    expect(
      within(health).getByRole('button', { name: 'Budget for a category in Health' }),
    ).toBeInTheDocument();
  });

  it('shows apart what a group without its own budget spent outside its planned categories (I-037)', async () => {
    useBudget(monthWithSpendingOutsideThePlan);
    renderApp('/budget');

    const subscriptions = await screen.findByRole('region', { name: 'Subscriptions' }, LOADED);
    // Its bar and left count only Phone and Music, both on plan: not over
    const head = within(subscriptions).getByRole('button', { name: /^Subscriptions/ });
    expect(head).toHaveTextContent('500 ₴ of 500 ₴');
    expect(head).toHaveTextContent('0 ₴ left');
    expect(subscriptions).toHaveTextContent('+ 150 ₴ in categories without a budget');
    // The month counts it all
    expect(screen.getByRole('region', { name: 'The month' })).toHaveTextContent('Spent31 632 ₴');
    // Groups with nothing spent outside their plan have no such line: Daily living has its own budget
    const daily = screen.getByRole('region', { name: 'Daily living' });
    expect(within(daily).getByRole('button', { name: /^Daily living/ })).toHaveTextContent(
      '12 286 ₴ of 22 000 ₴',
    );
    expect(daily).not.toHaveTextContent('in categories without a budget');
  });

  it('shows under the month on the desktop how the total is planned and the spending outside the plan', async () => {
    setScreenWidth(1280);
    useBudget(plannedMonth);
    const user = userEvent.setup();
    renderApp('/budget');

    const split = await screen.findByRole(
      'region',
      { name: /^How the 50.000.₴ is planned$/ },
      LOADED,
    );
    // What was planned (owner's review of PR #139, I-046): groups with their own budget, and Subscriptions (none of its
    // own) as its two categories, each named with its group
    const legend = within(split).getAllByRole('button');
    expect(legend).toHaveLength(5);
    for (const [row, text] of [
      [legend[0], 'Home expenses23 000 ₴46%'],
      [legend[1], 'Daily living22 000 ₴44%'],
      [legend[2], 'Entertainment2 000 ₴4%'],
      [legend[3], 'PhoneSubscriptions300 ₴<1%'],
      [legend[4], 'Music & streamingSubscriptions200 ₴<1%'],
    ] as const)
      expect(row).toHaveTextContent(text);
    expect(split).toHaveTextContent('Not planned in a group2 500 ₴5%');

    const outside = screen.getByRole('region', { name: 'Spent outside the plan' });
    expect(outside).toHaveTextContent('2 586 ₴ in categories without a budget');
    const rows = within(outside).getAllByRole('button');
    expect(rows).toHaveLength(2);
    // As Transactions' "Where it went": the amount and its share of the month's 31 482 spent
    expect(rows[0]).toHaveTextContent('Clothing1 890 ₴6%');
    expect(rows[1]).toHaveTextContent('Activities696 ₴2%');
    // A row opens New budget with its category picked
    await user.click(rows[0] ?? outside);
    const dialog = await screen.findByRole('dialog', { name: 'New budget in Daily living' });
    expect(within(dialog).getByRole('radio', { name: 'Clothing' })).toBeChecked();
  });

  it.each([
    { on: 'the phone', width: 375 },
    { on: 'the tablet', width: 768 },
  ])(
    'lists every row on $on, in no scroll area, so a swipe there moves the page (B-034)',
    async ({ width }) => {
      setScreenWidth(width);
      useBudget(monthWithLongLists);
      renderApp('/budget');

      const plan = await screen.findByRole('region', { name: /is planned$/ }, LOADED);
      expect(plan).toHaveTextContent('Not planned in a group');
      expect(within(plan).queryByRole('button', { name: /^Show/ })).not.toBeInTheDocument();
      const outside = screen.getByRole('region', { name: 'Spent outside the plan' });
      for (const list of [plan, outside])
        expect(list.querySelectorAll('.mantine-ScrollArea-viewport')).toHaveLength(0);
    },
  );

  it('shows a long list’s first 10 rows on the desktop until Show all, and again in another month (I-057)', async () => {
    setScreenWidth(1280);
    useBudget(monthWithLongLists);
    const user = userEvent.setup();
    renderApp('/budget');

    const plan = () => screen.findByRole('region', { name: /is planned$/ }, LOADED);
    // Thirteen rows: twelve planned and what's in no group
    const showAll = await within(await plan()).findByRole('button', { name: 'Show all 13' });
    expect(showAll).toHaveAttribute('aria-expanded', 'false');
    expect(within(await plan()).getAllByRole('button')).toHaveLength(10 + 1);
    expect(await plan()).toHaveTextContent('Parking');
    expect(await plan()).not.toHaveTextContent('Not planned in a group');
    // Nine rows show whole, with no line under them
    const outside = screen.getByRole('region', { name: 'Spent outside the plan' });
    expect(within(outside).getAllByRole('button')).toHaveLength(9);
    expect(outside).toHaveTextContent('Software');

    await user.click(showAll);
    expect(await plan()).toHaveTextContent('Not planned in a group');
    const showLess = within(await plan()).getByRole('button', { name: 'Show less' });
    expect(showLess).toHaveAttribute('aria-expanded', 'true');
    expect(showLess).toHaveFocus();
    await user.click(showLess);
    expect(await plan()).not.toHaveTextContent('Not planned in a group');

    // Not remembered: opened, then another month
    await user.click(within(await plan()).getByRole('button', { name: 'Show all 13' }));
    const [previous] = screen.getAllByRole('button', {
      name: `${monthName(last)} ${last.slice(0, 4)}`,
    });
    if (!previous) throw new Error('no previous month');
    await user.click(previous);
    expect(
      await screen.findByRole('heading', { name: new RegExp(monthName(last)) }, LOADED),
    ).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Show all 13' }, LOADED)).toBeInTheDocument();
  });

  it('says no group has a budget yet instead of an empty bar, the spending listed under it (I-046)', async () => {
    setScreenWidth(1280);
    useBudget(monthWithNothingInGroups);
    renderApp('/budget');

    const plan = await screen.findByRole(
      'region',
      { name: /^How the 50.000.₴ is planned$/ },
      LOADED,
    );
    expect(plan).toHaveTextContent('No group has a budget yet.');
    expect(within(plan).queryByTestId('plan-split')).not.toBeInTheDocument();
    expect(within(plan).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Spent outside the plan' })).toHaveTextContent(
      '31 482 ₴ in categories without a budget',
    );
  });

  it('deletes the month’s plan after asking', async () => {
    const sent = useBudget(plannedMonth);
    const user = userEvent.setup();
    renderApp('/budget');

    await screen.findByTestId('month-left', {}, LOADED);
    // The desktop's button under the month and the phone's after the groups: one shows, by the CSS
    const [deleteButton] = screen.getAllByRole('button', { name: /^Delete .*’s plan$/ });
    if (!deleteButton) throw new Error('no Delete plan button');
    await user.click(deleteButton);
    const dialog = await screen.findByRole('dialog', { name: /^Delete .*’s plan\?$/ });
    expect(dialog).toHaveTextContent('Transactions stay');
    await user.click(within(dialog).getByRole('button', { name: 'Delete plan' }));
    expect(await screen.findByText(/’s plan is deleted$/)).toBeInTheDocument();
    expect(sent).toEqual([{ url: `DELETE /api/budget?month=${month}`, body: null }]);
  });

  it('says when the plan couldn’t be deleted, after the alert icon (I-035)', async () => {
    useBudget(plannedMonth);
    server.use(http.delete('/api/budget', () => new HttpResponse(null, { status: 503 })));
    const user = userEvent.setup();
    renderApp('/budget');

    await screen.findByTestId('month-left', {}, LOADED);
    const [deleteButton] = screen.getAllByRole('button', { name: /^Delete .*’s plan$/ });
    if (!deleteButton) throw new Error('no Delete plan button');
    await user.click(deleteButton);
    const dialog = await screen.findByRole('dialog', { name: /^Delete .*’s plan\?$/ });
    await user.click(within(dialog).getByRole('button', { name: 'Delete plan' }));
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent(
      'Couldn’t delete the plan. Check the connection and try again.',
    );
    expect(alert.querySelector('svg')).toBeInTheDocument();
  });

  it('warns about a budget that doesn’t fit its group and saves it anyway (I-050)', async () => {
    const sent = useBudget(plannedMonth);
    const user = userEvent.setup();
    renderApp('/budget');

    await user.click(await screen.findByRole('button', { name: /^Eating out/ }, LOADED));
    const dialog = await screen.findByRole('dialog', { name: 'Eating out' });
    expect(within(dialog).getByText(/so up to/)).toHaveTextContent(
      'Daily living: 22 000 ₴. Its other categories take 14 500 ₴, so up to 7 500 ₴ fits here.',
    );
    const field = within(dialog).getByRole('textbox');
    await user.clear(field);
    await user.type(field, '9000');
    // Said as it is typed, in orange, not as an error: the field isn't red
    expect(within(dialog).getByRole('status')).toHaveTextContent(
      'This makes Daily living 1 500 ₴ over budget.',
    );
    expect(field).not.toHaveAttribute('aria-invalid', 'true');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(sent).toEqual([
        { url: '/api/budget/categories/c-eating', body: { month, amount: 9_000 } },
      ]);
    });
  });

  it('says in red on the slip how much more is planned than the month’s budget (I-050, I-051)', async () => {
    // The groups take 47 500 of a 46 000 budget
    useBudget((asked) => ({ ...plannedMonth(asked), total: 46_000 }));
    renderApp('/budget');

    const over = await screen.findByTestId('month-free', {}, LOADED);
    expect(over).toHaveTextContent('Over the budget by 1 500 ₴');
    expect(over).toHaveTextContent(
      'What’s planned and what was spent beyond the plan come to 47 500 ₴. That is 1 500 ₴ more than the 46 000 ₴ budget.',
    );
    // The slim bar says it too, next to what's left
    expect(screen.getByTestId('slim-free')).toHaveTextContent('1 500 ₴ over budget');
    expect(screen.getByRole('region', { name: 'The month' })).not.toHaveTextContent('Free');
  });

  it('shows what was spent beyond the plan on the slip’s bar, and takes it out of the free money (I-051)', async () => {
    // 4 720 spent in categories no budget covers and 807 over three categories' budgets, in 62 000 with 3 000 for jars
    useBudget((asked) => ({
      ...monthWithLongLists(asked),
      total: 62_000,
      jars: [
        {
          id: 'j-car',
          name: 'Car',
          icon: 'Car',
          color: 'Blue',
          currency: 'UAH',
          planned: 3_000,
          setAside: 0,
          isClosed: false,
          planOrder: 0,
        },
      ],
    }));
    renderApp('/budget');

    const free = await screen.findByTestId('month-free', {}, LOADED);
    expect(free).toHaveTextContent('Free 4 373 ₴');
    const slip = screen.getByRole('region', { name: 'The month' });
    const beyond = within(slip).getByText('Spent beyond the plan').closest('li');
    expect(beyond).toHaveTextContent('Spent beyond the plan 5 527 ₴');
    expect(beyond).toHaveTextContent(
      '4 720 ₴ spent in categories the plan has no budget for, and 807 ₴ spent over budgets. It all comes out of the free money.',
    );
    expect(within(slip).getByText('Still to spend').closest('li')).toHaveTextContent(
      'and 3 000 ₴ planned for jars.',
    );
    expect(screen.getByTestId('slim-free')).toHaveTextContent('4 373 ₴ free');
  });

  it('shows a category’s budget in dollars in dollars, with the hryvnias at today’s rate (I-041)', async () => {
    useBudget(monthWithRentInDollars);
    renderApp('/budget');

    const home = await screen.findByRole('region', { name: 'Home expenses' }, LOADED);
    const rent = within(home).getByRole('button', { name: /^Rent/ });
    expect(rent).toHaveTextContent(`${shown(150, 'USD')} left`);
    expect(rent).toHaveTextContent(
      `${shown(350, 'USD')} of ${shown(500, 'USD')} ≈ ${shown(20_675, 'UAH')}`,
    );
  });

  it('plans a category in dollars: the currency beside the amount, the hryvnias under it (I-041)', async () => {
    const sent = useBudget(plannedMonth);
    server.use(
      http.get('/api/accounts', () => HttpResponse.json(OVERVIEW)),
      http.get('/api/rates', () =>
        HttpResponse.json({
          date: month,
          status: 'Current',
          rates: [{ currency: 'USD', rate: 41.35 }],
        }),
      ),
    );
    const user = userEvent.setup();
    renderApp('/budget');

    const home = await screen.findByRole('region', { name: 'Home expenses' }, LOADED);
    await user.click(
      within(home).getByRole('button', { name: 'Budget for another Home expenses category' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'New budget in Home expenses' });
    await user.click(within(dialog).getByRole('radio', { name: 'Bills' }));
    await user.type(within(dialog).getByRole('textbox'), '100');
    await user.click(within(dialog).getByRole('button', { name: /^Currency/ }));
    await user.click(await screen.findByRole('button', { name: /^USD/, hidden: true }, LOADED));
    expect(
      await within(dialog).findByText(`≈ ${shown(4_135, 'UAH')} at today’s NBU rate`),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(sent).toEqual([
        { url: '/api/budget/categories/c-bills', body: { month, amount: 100, currency: 'USD' } },
      ]);
    });
  });

  it('shows a total and a group’s budget in dollars in dollars, with the hryvnias at today’s rate, and left and spent in hryvnias (I-042)', async () => {
    useBudget(monthInDollars);
    renderApp('/budget');

    const daily = await screen.findByRole('region', { name: 'Daily living' }, LOADED);
    const slip = screen.getByRole('region', { name: 'The month' });
    expect(slip).toHaveTextContent(`Left of ${shown(1_300, 'USD')} ≈ ${shown(53_755, 'UAH')}`);
    // What's left in the report currency, 53 755 − 31 482 ₴ spent, with what it is in dollars under it (owner,
    // 2026-12-11)
    expect(slip).toHaveTextContent(`${shown(22_273, 'UAH')}≈ ${shown(540, 'USD')}`);
    // Spent in the report currency (owner, 2026-12-11)
    expect(slip).toHaveTextContent(`Spent${shown(31_482, 'UAH')}`);
    const head = within(daily).getByRole('button', { name: /^Daily living/ });
    expect(head).toHaveTextContent(`${shown(300, 'USD')} left`);
    expect(head).toHaveTextContent(
      `${shown(300, 'USD')} of ${shown(600, 'USD')} ≈ ${shown(24_810, 'UAH')}`,
    );
  });

  it('plans the month’s total in dollars: the currency beside the amount (I-042)', async () => {
    const sent = useBudget(plannedMonth);
    server.use(
      http.get('/api/accounts', () => HttpResponse.json(OVERVIEW)),
      http.get('/api/rates', () =>
        HttpResponse.json({
          date: month,
          status: 'Current',
          rates: [{ currency: 'USD', rate: 41.35 }],
        }),
      ),
    );
    const user = userEvent.setup();
    renderApp('/budget');

    await user.click(await screen.findByRole('button', { name: 'Change budget' }, LOADED));
    const dialog = await screen.findByRole('dialog', { name: /’s budget$/ });
    const amount = within(dialog).getByRole('textbox');
    await user.clear(amount);
    await user.type(amount, '1000');
    await user.click(within(dialog).getByRole('button', { name: /^Currency/ }));
    await user.click(await screen.findByRole('button', { name: /^USD/, hidden: true }, LOADED));
    // $1 000 is 41 350 ₴: less than the 47 500 ₴ the groups take, said in dollars, and it still saves (I-050)
    expect(
      await within(dialog).findByText(
        `This makes ${monthName(month)} ${shown(149, 'USD')} over budget.`,
      ),
    ).toBeInTheDocument();

    await user.clear(amount);
    await user.type(amount, '1300');
    // $1 300 holds them: no warning
    expect(await within(dialog).findByText(/≈ 53 755 ₴ at today’s NBU rate/)).toBeInTheDocument();
    expect(within(dialog).queryByRole('status')).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(sent).toEqual([
        { url: '/api/budget/total', body: { month, amount: 1_300, currency: 'USD' } },
      ]);
    });
  });

  it('starts a month not planned from the last one', async () => {
    const sent = useBudget((asked) => notPlannedMonth(asked, last));
    const user = userEvent.setup();
    renderApp('/budget');

    const start = await screen.findByRole('button', { name: /^Start from/ }, LOADED);
    expect(screen.getByRole('button', { name: 'Start empty' })).toBeInTheDocument();
    // It copies last month's budget too, and says how much (I-044)
    expect(
      screen.getByText(/the same budget \(50 000 ₴\), groups and categories/),
    ).toBeInTheDocument();
    // The slip in this state too, with what was spent (owner's review of PR #115)
    expect(screen.getByRole('region', { name: 'The month' })).toHaveTextContent('Spent31 482 ₴');
    await user.click(start);
    expect(await screen.findByText(/starts from .*’s plan/)).toBeInTheDocument();
    expect(sent).toEqual([{ url: '/api/budget/start', body: { month, copyLast: true } }]);
  });

  it('starts a month empty with what you expect to earn, never without it (I-044)', async () => {
    const sent = useBudget((asked) => notPlannedMonth(asked, last));
    const user = userEvent.setup();
    renderApp('/budget');

    await user.click(await screen.findByRole('button', { name: 'Start empty' }, LOADED));
    const dialog = await screen.findByRole('dialog', { name: /^Plan / });
    const field = within(dialog).getByRole('textbox', { name: 'Month’s budget' });
    // Empty, no hint (owner: "all should be empty"), and what it is under it
    expect(field).toHaveValue('');
    expect(dialog).toHaveTextContent('What you expect to earn this month.');
    const start = within(dialog).getByRole('button', { name: /^Start / });
    await user.click(start);
    expect(
      await within(dialog).findByText('Enter what you expect to earn this month.'),
    ).toBeInTheDocument();
    expect(sent).toEqual([]);

    await user.type(field, '45000');
    await user.click(start);
    await waitFor(() => {
      expect(sent).toEqual([
        { url: '/api/budget/start', body: { month, copyLast: false, total: 45_000 } },
      ]);
    });
  });

  it('starts a month once when Enter is pressed again while it is being saved (B-049)', async () => {
    useBudget((asked) => notPlannedMonth(asked, last));
    const answer = gate();
    let asked = 0;
    server.use(
      http.post('/api/budget/start', async () => {
        asked += 1;
        await answer.opened;
        return new HttpResponse(null, { status: 500 });
      }),
    );
    renderApp('/budget');

    await userEvent.click(await screen.findByRole('button', { name: 'Start empty' }, LOADED));
    const dialog = await screen.findByRole('dialog', { name: /^Plan / });
    const field = within(dialog).getByRole('textbox', { name: 'Month’s budget' });
    await userEvent.type(field, '45000{Enter}');
    await waitFor(() => {
      expect(asked).toBe(1);
    });
    await userEvent.type(field, '{Enter}');
    answer.open();

    await waitFor(() => {
      expect(within(dialog).getByRole('button', { name: /^Start / })).toBeEnabled();
    });
    expect(asked).toBe(1);
  });

  it('changes the month’s budget but never removes it, and says how much came in so far (I-044)', async () => {
    const sent = useBudget((asked) => ({ ...plannedMonth(asked), income: 32_000 }));
    const user = userEvent.setup();
    renderApp('/budget');

    // The loaded month's slip (the one shown while loading has none)
    expect(await screen.findByTestId('month-income', {}, LOADED)).toHaveTextContent(
      'Income so far: 32 000 ₴ of 50 000 ₴',
    );
    await user.click(screen.getByRole('button', { name: 'Change budget' }));
    const dialog = await screen.findByRole('dialog', { name: /’s budget$/ });
    // Saved as its last figure: no Remove budget, and emptied it isn't saved
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Remove budget' })).not.toBeInTheDocument();
    await user.clear(within(dialog).getByRole('textbox', { name: 'Month’s budget' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(
      await within(dialog).findByText('Enter what you expect to earn this month.'),
    ).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('says how the month’s budget is made once an income was added to it, and changes only what was planned (I-049)', async () => {
    // 50 000 ₴ planned, mum's 2 000 ₴ and a 1 500 ₴ bonus added
    const sent = useBudget((asked) => ({
      ...plannedMonth(asked),
      total: 53_500,
      added: [
        {
          id: 'gift',
          personId: 'olena',
          date: `${asked}-03`,
          category: 'Gifts',
          note: 'From mom',
          amount: 2_000,
          fromJar: false,
        },
        {
          id: 'bonus',
          personId: 'olena',
          date: `${asked}-04`,
          category: 'Bonus',
          note: null,
          amount: 1_500,
          fromJar: false,
        },
      ],
    }));
    const user = userEvent.setup();
    renderApp('/budget');

    const figure = await screen.findByTestId('budget-made', {}, LOADED);
    expect(figure).toHaveTextContent('53 500 ₴');
    // A screen reader hears the sum
    expect(figure).toHaveTextContent(
      '50 000 ₴ planned + 2 000 ₴ From mom + 1 500 ₴ Bonus = 53 500 ₴',
    );
    figure.focus();
    const hint = await screen.findByRole('tooltip');
    expect(
      within(hint)
        .getAllByRole('term')
        .map((term) =>
          `${term.textContent} ${term.nextElementSibling?.textContent ?? ''}`.replace(
            /\u00a0/g,
            ' ',
          ),
        ),
    ).toEqual([
      'Planned 50 000 ₴',
      'Gifts, From mom + 2 000 ₴',
      'Bonus + 1 500 ₴',
      'Budget 53 500 ₴',
    ]);

    // Change budget changes what was planned; the incomes stay on top of it
    await user.click(screen.getByRole('button', { name: 'Change budget' }));
    const dialog = await screen.findByRole('dialog', { name: /’s budget$/ });
    const amount = within(dialog).getByRole('textbox', { name: 'Month’s budget' });
    expect(amount).toHaveValue('50 000');
    await user.clear(amount);
    await user.type(amount, '48000');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(sent).toEqual([{ url: '/api/budget/total', body: { month, amount: 48_000 } }]);
    });
  });

  it('sums a dollar budget with a hryvnia gift in hryvnias, each part in its own currency in the hint (I-060)', async () => {
    // $1 300 planned (53 755 ₴ at today's 41.35) and mum's 2 000 ₴ added: the API sums them in hryvnias
    const sent = useBudget((asked) => ({
      ...plannedMonth(asked),
      total: 55_755,
      plannedTotal: 1_300,
      plannedCurrency: 'USD',
      lineRates: { USD: 41.35 },
      added: [
        {
          id: 'gift',
          personId: 'olena',
          date: `${asked}-03`,
          category: 'Gifts',
          note: null,
          amount: 2_000,
          fromJar: false,
          currency: 'UAH',
          original: 2_000,
          inMonth: 2_000,
        },
      ],
    }));
    const user = userEvent.setup();
    renderApp('/budget');

    const figure = await screen.findByTestId('budget-made', {}, LOADED);
    expect(figure).toHaveTextContent('55 755 ₴');
    expect(figure).toHaveTextContent('$1 300 planned + 2 000 ₴ Gifts = 55 755 ₴');
    figure.focus();
    const hint = await screen.findByRole('tooltip');
    expect(
      within(hint)
        .getAllByRole('term')
        .map((term) =>
          `${term.textContent} ${term.nextElementSibling?.textContent ?? ''}`.replace(
            /\u00a0/g,
            ' ',
          ),
        ),
    ).toEqual(['Planned $1 300', 'Gifts + 2 000 ₴', 'Budget 55 755 ₴']);

    // The editor still changes what was planned, in dollars
    await user.click(screen.getByRole('button', { name: 'Change budget' }));
    const dialog = await screen.findByRole('dialog', { name: /’s budget$/ });
    const amount = within(dialog).getByRole('textbox', { name: 'Month’s budget' });
    expect(amount).toHaveValue('1 300');
    await user.clear(amount);
    await user.type(amount, '1400');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(sent).toEqual([
        { url: '/api/budget/total', body: { month, amount: 1_400, currency: 'USD' } },
      ]);
    });
  });

  it('shows the month’s budget plain while no income was added to it (I-049)', async () => {
    useBudget((asked) => plannedMonth(asked));
    renderApp('/budget');

    expect(await screen.findByTestId('month-left', {}, LOADED)).toBeInTheDocument();
    expect(screen.getByText(/^Left of 50 000 ₴$/)).toBeInTheDocument();
    expect(screen.queryByTestId('budget-made')).not.toBeInTheDocument();
  });

  it('lists money taken out of jars to spend in the budget’s hint (I-053)', async () => {
    // 50 000 ₴ planned, 12 000 ₴ taken out of Summer in the Carpathians to spend
    useBudget((asked) => ({
      ...plannedMonth(asked),
      total: 62_000,
      added: [
        {
          id: 'carpathians',
          personId: 'olena',
          date: `${asked}-03`,
          category: null,
          note: null,
          amount: 12_000,
          jar: 'Summer in the Carpathians',
          fromJar: true,
        },
      ],
    }));
    renderApp('/budget');

    const figure = await screen.findByTestId('budget-made', {}, LOADED);
    expect(figure).toHaveTextContent(
      '50 000 ₴ planned + 12 000 ₴ taken out of Summer in the Carpathians = 62 000 ₴',
    );
    figure.focus();
    const hint = await screen.findByRole('tooltip');
    expect(hint).toHaveTextContent('Taken out of Summer in the Carpathians+ 12 000 ₴');
  });

  it('says beside Spent how much was left out of the budget, and what (I-053)', async () => {
    useBudget((asked) => ({
      ...plannedMonth(asked),
      notCounted: [
        {
          id: 'laptop',
          personId: 'olena',
          date: `${asked}-03`,
          category: 'Electronics',
          note: 'MacBook Air',
          amount: 34_000,
        },
        {
          id: 'cable',
          personId: 'olena',
          date: `${asked}-04`,
          category: 'Electronics',
          note: null,
          amount: 500,
        },
      ],
    }));
    renderApp('/budget');

    const aside = await screen.findByTestId('month-not-counted', {}, LOADED);
    expect(aside).toHaveTextContent('34 500 ₴ not counted');
    // Spent is only what counts, the figure beside it what doesn't
    expect(aside.closest('dd')).toHaveTextContent(/^31 482 ₴/);
    aside.focus();
    const hint = await screen.findByRole('tooltip');
    expect(
      within(hint)
        .getAllByRole('term')
        .map((term) =>
          `${term.textContent} ${term.nextElementSibling?.textContent ?? ''}`.replace(
            /\u00a0/g,
            ' ',
          ),
        ),
    ).toEqual(['MacBook Air 34 000 ₴', 'Electronics 500 ₴', 'Still in reports 34 500 ₴']);
  });

  it('says nothing beside Spent while every expense counts (I-053)', async () => {
    useBudget((asked) => plannedMonth(asked));
    renderApp('/budget');

    expect(await screen.findByTestId('month-left', {}, LOADED)).toBeInTheDocument();
    expect(screen.queryByTestId('month-not-counted')).not.toBeInTheDocument();
  });

  it('says when the budget couldn’t be loaded', async () => {
    server.use(http.get('/api/budget', () => new HttpResponse(null, { status: 500 })));
    renderApp('/budget');

    expect(
      await screen.findByText(
        'Couldn’t load the budget. Check the connection and try again.',
        {},
        LOADED,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('the Transactions page’s Budget box (I-038)', () => {
  it('lists the first 3 budgets closest to running out, groups among them, and how many more', async () => {
    useBudget(plannedMonth);
    const user = userEvent.setup();
    const { router } = renderApp('/transactions');

    const box = await screen.findByTestId('budget-summary', {}, LOADED);
    expect(box).toHaveTextContent('18 518 ₴ left');
    const rows = Array.from(box.querySelectorAll('[data-testid="budget-summary-row"]'));
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('Eating out607 ₴ over');
    expect(rows[1]).toHaveTextContent('Rent0 ₴ left');
    expect(rows[2]).toHaveTextContent('Phone0 ₴ left');
    // Music, Home expenses, Daily living, Food, Transportation and Entertainment
    expect(within(box).getByTestId('budget-summary-more')).toHaveTextContent('+ 6 more');
    expect(within(box).getByText('6 more budgets, open the Budget page')).toBeInTheDocument();

    await user.click(within(box).getByTestId('budget-summary-more'));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/budget');
    });
  });

  it('has no “more” when every budget fits', async () => {
    useBudget((m) => {
      const planned = plannedMonth(m);
      const daily = planned.groups.find((g) => g.id === 'g-daily');
      return { ...planned, groups: daily ? [{ ...daily, budget: null }] : [] };
    });
    renderApp('/transactions');

    const box = await screen.findByTestId('budget-summary', {}, LOADED);
    // The box has drawn its rows: Eating out, Transportation, Food
    expect(box.querySelectorAll('[data-testid="budget-summary-row"]')).toHaveLength(3);
    expect(within(box).queryByTestId('budget-summary-more')).toBeNull();
  });
});

describe('the reminder banner', () => {
  it('shows over other pages while this month isn’t planned, until it is closed', async () => {
    useBudget((asked) => notPlannedMonth(asked, last));
    const user = userEvent.setup();
    renderApp('/no-such-page');

    const banner = await screen.findByText(/has no budget yet\./, {}, LOADED);
    expect(banner.closest('[role="status"]')).toHaveTextContent(/Start from .*’s plan/);
    await user.click(screen.getByRole('button', { name: 'Close' }));
    // Its page is still there; the banner stays closed this month
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.queryByText(/has no budget yet\./)).toBeNull();
  });

  it('doesn’t show for someone who has never planned a month', async () => {
    useBudget((asked) => notPlannedMonth(asked, null));
    const { queryClient } = renderApp('/no-such-page');

    expect(await screen.findByRole('heading', { level: 1 }, LOADED)).toBeInTheDocument();
    // The month's budget has come: nothing more is on its way
    await waitFor(() => {
      expect(queryClient.getQueryState(['budget', month])?.status).toBe('success');
    });
    expect(screen.queryByText(/has no budget yet\./)).toBeNull();
  });

  it('puts the Jars card after every group, and lets no saved money below zero go into jars (F-034)', async () => {
    // More was spent than came in: income minus expenses is below zero, what's left of the budgets isn't
    useBudget((asked) => ({
      ...plannedMonth(asked),
      saved: { leftOfBudgets: 2_381, net: -68_992, intoJars: 0, toTaxes: 0 },
    }));
    server.use(
      http.get('/api/jars', () => HttpResponse.json(JARS)),
      http.get('/api/accounts', () => HttpResponse.json(OVERVIEW_WITH_JARS)),
    );
    renderApp('/budget');

    const jars = await screen.findByRole('region', { name: 'Jars' }, LOADED);
    const cards = screen
      .getAllByRole('region')
      .filter((region) => region.closest('section') === region && region.id.startsWith('budget-'));
    expect(cards.at(-1)).toBe(jars);

    await userEvent.click(within(jars).getByRole('button', { name: 'Put into jars' }));
    const dialog = await screen.findByRole('dialog', { name: /saved money into jars$/ });
    expect(within(dialog).getByRole('radio', { name: /left of the budgets/ })).toBeChecked();
    expect(within(dialog).getByRole('radio', { name: /income minus expenses/ })).toBeDisabled();
  });

  it('puts all the saved money, or the rest of it, into one jar with one tap (I-065)', async () => {
    useBudget((asked) => ({
      ...plannedMonth(asked),
      saved: { leftOfBudgets: 10_000, net: 7_000, intoJars: 1_000, toTaxes: 0 },
    }));
    server.use(
      http.get('/api/jars', () => HttpResponse.json(JARS)),
      http.get('/api/accounts', () => HttpResponse.json(OVERVIEW_WITH_JARS)),
    );
    const user = userEvent.setup();
    renderApp('/budget');

    const jars = await screen.findByRole('region', { name: 'Jars' }, LOADED);
    await user.click(await within(jars).findByRole('button', { name: 'Put into jars' }));
    const dialog = within(await screen.findByRole('dialog', { name: /saved money into jars$/ }));
    const car = dialog.getByRole('textbox', { name: 'Into Car' });
    const cushion = dialog.getByRole('textbox', { name: 'Into Dollar cushion' });

    // All of what isn't in jars already; then nothing is left for the others
    await user.click(dialog.getByRole('button', { name: 'All into Car' }));
    expect(car).toHaveValue('9000');
    expect(car).not.toHaveFocus();
    expect(dialog.getByRole('button', { name: /^Put 9.000.₴ into jars$/ })).toBeEnabled();
    expect(dialog.queryByRole('button', { name: /^(All|Rest) into/ })).toBeNull();

    // The rest beside an amount typed by hand, from the keyboard too
    await user.clear(car);
    await user.type(car, '2500');
    dialog.getByRole('button', { name: 'Rest into Dollar cushion' }).focus();
    await user.keyboard('{Enter}');
    expect(cushion).toHaveValue('6500');
    expect(cushion).toHaveFocus();
    expect(car).toHaveValue('2500');

    // The other way's amount once it is selected
    await user.clear(car);
    await user.clear(cushion);
    await user.click(dialog.getByRole('radio', { name: /income minus expenses/ }));
    await user.click(dialog.getByRole('button', { name: 'All into Car' }));
    expect(car).toHaveValue('6000');

    // More given than saved: nothing to take
    await user.clear(car);
    await user.type(car, '6001');
    expect(car).toHaveValue('6001');
    expect(dialog.queryByRole('button', { name: /^(All|Rest) into/ })).toBeNull();
  });

  it('doesn’t offer the Taxes jar for the saved money, as the app fills it (B-051)', async () => {
    const line = {
      icon: 'Coins',
      color: 'Gray',
      currency: 'UAH',
      setAside: 0,
      isClosed: false,
      planOrder: 0,
    } as const;
    // A plan saved for it before stays, but takes nothing when the split is filled by the plan
    useBudget((asked) => ({
      ...plannedMonth(asked),
      saved: { leftOfBudgets: 5_000, net: 0, intoJars: 0, toTaxes: 0 },
      jars: [
        { ...line, id: 'jar-taxes', name: 'Taxes', planned: 4_000 },
        { ...line, id: 'car', name: 'Car', planned: 5_000, planOrder: 1 },
      ],
    }));
    server.use(
      http.get('/api/jars', () => HttpResponse.json([TAXES_JAR, ...JARS])),
      http.get('/api/accounts', () => HttpResponse.json(OVERVIEW_WITH_JARS)),
    );
    const user = userEvent.setup();
    renderApp('/budget');

    const jars = await screen.findByRole('region', { name: 'Jars' }, LOADED);
    await user.click(await within(jars).findByRole('button', { name: 'Put into jars' }));
    const dialog = await screen.findByRole('dialog', { name: /saved money into jars$/ });
    await user.click(within(dialog).getByRole('button', { name: /^Fill by/ }));
    expect(within(dialog).getByRole('textbox', { name: 'Into Car' })).toHaveValue('5000');
    expect(within(dialog).queryByRole('textbox', { name: 'Into Taxes' })).toBeNull();
  });

  it('only takes a plan saved for the Taxes jar before out of the month (B-051)', async () => {
    const sent = useBudget((asked) => ({
      ...plannedMonth(asked),
      jars: [
        {
          id: 'jar-taxes',
          name: 'Taxes',
          icon: 'Coins',
          color: 'Gray',
          currency: 'UAH',
          planned: 1_000,
          setAside: 0,
          isClosed: false,
          planOrder: 0,
        },
      ],
    }));
    server.use(http.get('/api/jars', () => HttpResponse.json([TAXES_JAR])));
    renderApp('/budget');

    await userEvent.click(await screen.findByTestId('budget-jar-row', {}, LOADED));
    const dialog = await screen.findByRole('dialog', { name: /^Taxes/ });
    const remove = within(dialog).getByRole('button', { name: /^Remove/ });
    expect(within(dialog).queryByRole('textbox')).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'Save' })).toBeNull();
    await userEvent.click(remove);
    await waitFor(() => {
      expect(sent).toEqual([{ url: '/api/budget/jars/jar-taxes', body: { month, amount: null } }]);
    });
  });

  it('doesn’t offer the Taxes jar to plan, as the app fills it (B-051)', async () => {
    useBudget(plannedMonth);
    server.use(
      http.get('/api/jars', () =>
        HttpResponse.json([TAXES_JAR, ...JARS.filter((jar) => jar.currency === 'USD')]),
      ),
    );
    renderApp('/budget');

    const jars = await screen.findByRole('region', { name: 'Jars' }, LOADED);
    await userEvent.click(await within(jars).findByRole('button', { name: /^Plan a jar for/ }));
    const dialog = await screen.findByRole('dialog', { name: /^Plan a jar for/ });
    expect(within(dialog).getByRole('radio', { name: 'Dollar cushion' })).toBeChecked();
    expect(within(dialog).queryByRole('radio', { name: 'Taxes' })).toBeNull();
  });

  it('doesn’t say it is too much while the saved money is being put into jars (B-047)', async () => {
    // After the save the budget comes at once, the jars only when let through
    const jarsGate = gate();
    let saved = false;
    useBudget((asked) => ({
      ...plannedMonth(asked),
      saved: { leftOfBudgets: 10_000, net: 0, intoJars: saved ? 8_000 : 0, toTaxes: 0 },
    }));
    server.use(
      http.get('/api/jars', async () => {
        if (saved) await jarsGate.opened;
        return HttpResponse.json(JARS);
      }),
      http.get('/api/accounts', () => HttpResponse.json(OVERVIEW_WITH_JARS)),
      http.post('/api/jars/saved-money', () => {
        saved = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const user = userEvent.setup();
    renderApp('/budget');

    const jars = await screen.findByRole('region', { name: 'Jars' }, LOADED);
    await user.click(await within(jars).findByRole('button', { name: 'Put into jars' }));
    const dialog = await screen.findByRole('dialog', { name: /saved money into jars$/ });
    await user.type(within(dialog).getByRole('textbox', { name: 'Into Car' }), '8000');
    await user.click(within(dialog).getByRole('button', { name: /^Put 8.000.₴ into jars$/ }));
    // The page behind has the new figures
    expect(await screen.findByTestId('month-into-jars')).toHaveTextContent('8 000 ₴ into jars');

    expect(dialog).toHaveTextContent('2 000 ₴');
    expect(dialog).not.toHaveTextContent('in jars already');
    expect(dialog).not.toHaveTextContent('more than');
    jarsGate.open();
    await waitFor(() => {
      expect(dialog).not.toBeInTheDocument();
    });
  });

  it('plans a dollar jar in dollars and warns when it goes over the total in hryvnias (I-039, I-050)', async () => {
    // Only the dollar jar is open: before I-039 the card wasn't drawn at all
    const sent = useBudget(plannedMonth);
    server.use(
      http.get('/api/jars', () => HttpResponse.json(JARS.filter((jar) => jar.currency === 'USD'))),
    );
    const user = userEvent.setup();
    renderApp('/budget');

    const jars = await screen.findByRole('region', { name: 'Jars' }, LOADED);
    await user.click(await within(jars).findByRole('button', { name: /^Plan a jar for/ }));
    const dialog = await screen.findByRole('dialog', { name: /^Plan a jar for/ });
    expect(within(dialog).getByRole('radio', { name: 'Dollar cushion' })).toBeChecked();
    const field = within(dialog).getByRole('textbox');
    // $100 is 4 135 ₴ at 41.35; the total's room is 50 000 − 47 500
    await user.type(field, '100');
    expect(dialog).toHaveTextContent('≈ 4 135 ₴ at today’s NBU rate');
    expect(within(dialog).getByRole('status')).toHaveTextContent(
      /^This makes \p{L}+ 1 635 ₴ over budget\.$/u,
    );
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(sent).toEqual([{ url: '/api/budget/jars/cushion', body: { month, amount: 100 } }]);
    });
  });

  it('shows a dollar jar’s row in dollars with the hryvnia figure, and puts saved money into it (I-039)', async () => {
    useBudget((asked) => ({
      ...plannedMonth(asked),
      jars: [
        {
          id: 'cushion',
          name: 'Dollar cushion',
          icon: 'Coins',
          color: 'Gray',
          currency: 'USD',
          planned: 50,
          setAside: 20,
          isClosed: false,
          planOrder: 0,
        },
      ],
    }));
    const parts: unknown[] = [];
    server.use(
      http.get('/api/jars', () => HttpResponse.json(JARS)),
      http.get('/api/accounts', () => HttpResponse.json(OVERVIEW_WITH_JARS)),
      http.post('/api/jars/saved-money', async ({ request }) => {
        parts.push(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const user = userEvent.setup();
    renderApp('/budget');

    const jars = await screen.findByRole('region', { name: 'Jars' }, LOADED);
    const row = within(jars).getByTestId('budget-jar-row');
    expect(row).toHaveTextContent('$30 to go');
    expect(row).toHaveTextContent('$20 of $50 ≈ 2 068 ₴ set aside');

    await user.click(await within(jars).findByRole('button', { name: 'Put into jars' }));
    const dialog = await screen.findByRole('dialog', { name: /saved money into jars$/ });
    // The saved money is in hryvnias: $30 to go is 1 241 ₴ (1 240.50 rounded)
    await user.click(within(dialog).getByRole('button', { name: /^Fill by/ }));
    expect(within(dialog).getByRole('textbox', { name: 'Into Dollar cushion' })).toHaveValue(
      '1241',
    );
    expect(dialog).toHaveTextContent('≈ $30 into the jar');
    await user.click(within(dialog).getByRole('button', { name: /^Put .* into jars$/ }));
    await waitFor(() => {
      expect(parts).toEqual([
        {
          month,
          way: 'LeftOfBudgets',
          parts: [{ jarId: 'cushion', accountId: 'mono-usd', amount: 1_241 }],
          family: false,
        },
      ]);
    });
  });

  it('offers nothing to put into jars when no way saved anything (F-034)', async () => {
    useBudget((asked) => ({
      ...plannedMonth(asked),
      saved: { leftOfBudgets: 0, net: -500, intoJars: 0, toTaxes: 0 },
    }));
    server.use(http.get('/api/jars', () => HttpResponse.json(JARS)));
    renderApp('/budget');

    const jars = await screen.findByRole('region', { name: 'Jars' }, LOADED);
    expect(jars).toHaveTextContent('Nothing to put into jars');
    expect(within(jars).queryByRole('button', { name: 'Put into jars' })).toBeNull();
  });

  it('says when the taxes took what was left, not only the spending (B-054)', async () => {
    useBudget((asked) => ({
      ...plannedMonth(asked),
      saved: { leftOfBudgets: 0, net: -1_000, intoJars: 0, toTaxes: 5_000 },
    }));
    server.use(http.get('/api/jars', () => HttpResponse.json(JARS)));
    renderApp('/budget');

    const jars = await screen.findByRole('region', { name: 'Jars' }, LOADED);
    expect(jars).toHaveTextContent('Nothing to put into jars. Spending and taxes took all of it.');
  });
});
