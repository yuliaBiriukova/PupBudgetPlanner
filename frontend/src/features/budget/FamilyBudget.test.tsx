import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppProviders } from '../../app/AppProviders';
import { LOADED, renderApp } from '../../test/render';
import { server } from '../../test/server';
import { familyOf } from '../family/familyViewsFakeApi';
import { JARS_IN_FAMILY, OVERVIEW_IN_FAMILY } from '../jars/jarsTestData';
import { ANDRIY_ID, OLENA_ID } from '../family/familyTestData';
import { FAMILY, whoseOf, WhoseMoneyContext } from '../family/whose';
import { WHO_KEY } from '../family/WhoseProvider';
import { shiftMonth, thisMonth } from './budget';
import { AmountLeft } from './BudgetLines';
import { monthBudgetQuery } from './budgetApi';
import { monthWithRentInDollars, notPlannedMonth, plannedMonth } from './budgetTestData';
import {
  familyMonth,
  familyMonthWithSpendingOutsideThePlan,
  familyNotPlanned,
} from './familyBudgetTestData';
import { familyMonthWithTaxes, monthWithTaxes } from '../taxes/taxesTestData';
import { setScreenWidth } from '../../test/screen';

const month = thisMonth();

/** Olena in a family with Andriy; the API answers both plans and keeps what the page sends. */
function useFamilyBudget(family: (month: string) => ReturnType<typeof familyMonth>) {
  const sent: { url: string; body: unknown }[] = [];
  server.use(
    http.get('/api/family', () => HttpResponse.json(familyOf('Couple'))),
    http.get('/api/budget', ({ request }) =>
      HttpResponse.json(plannedMonth(new URL(request.url).searchParams.get('month') ?? month)),
    ),
    http.get('/api/budget/family', ({ request }) =>
      HttpResponse.json(family(new URL(request.url).searchParams.get('month') ?? month)),
    ),
    http.put('/api/budget/*', async ({ request }) => {
      sent.push({ url: new URL(request.url).pathname, body: await request.json() });
      return new HttpResponse(null, { status: 204 });
    }),
    http.post('/api/budget/*', async ({ request }) => {
      sent.push({ url: new URL(request.url).pathname, body: await request.json() });
      return new HttpResponse(null, { status: 204 });
    }),
    http.get('/api/jars', () => HttpResponse.json([])),
    http.get('/api/push/key', () => HttpResponse.json({ publicKey: null })),
  );
  return sent;
}

describe('the family’s plan on the Budget page (F-036)', () => {
  beforeEach(() => {
    localStorage.setItem(WHO_KEY, FAMILY);
  });
  afterEach(() => {
    localStorage.removeItem(WHO_KEY);
  });

  it('follows the lens: the family’s plan, its bars split by who spent it, and who spent the month', async () => {
    useFamilyBudget((asked) => familyMonth(asked));
    renderApp('/budget');

    expect(await screen.findByTestId('month-left', {}, LOADED)).toHaveTextContent('26 900 ₴');
    const daily = screen.getByRole('region', { name: 'Daily living' });
    expect(within(daily).getByRole('button', { name: /^Food/ })).toHaveTextContent(
      '9 860 ₴ of 14 000 ₴You 2 140 ₴Andriy 7 720 ₴',
    );
    // Rent is all Andriy's: only his part is named
    const rent = within(screen.getByRole('region', { name: 'Home expenses' })).getByRole('button', {
      name: /^Rent/,
    });
    expect(rent).toHaveTextContent('Andriy 18 000 ₴');
    expect(rent).not.toHaveTextContent('You');
    const who = screen.getByRole('region', { name: 'Who spent it' });
    expect(who).toHaveTextContent('You5 240 ₴');
    expect(who).toHaveTextContent('Andriy27 860 ₴');
    // Anyone in the family can delete it (I-045)
    expect(screen.getAllByRole('button', { name: /^Delete .*’s plan$/ }).length).toBeGreaterThan(0);
  });

  it('deletes the family’s plan for everyone after asking, and the month is then not planned (I-045)', async () => {
    let deleted = false;
    const sent = useFamilyBudget((asked) =>
      deleted ? familyNotPlanned(asked, shiftMonth(asked, -1)) : familyMonth(asked),
    );
    server.use(
      http.delete('/api/budget/family', ({ request }) => {
        const url = new URL(request.url);
        sent.push({ url: `DELETE ${url.pathname}${url.search}`, body: null });
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const user = userEvent.setup();
    renderApp('/budget');

    await screen.findByTestId('month-left', {}, LOADED);
    // The desktop's button under the month and the phone's after the groups: one shows, by the CSS
    const [deleteButton] = screen.getAllByRole('button', { name: /^Delete .*’s plan$/ });
    if (!deleteButton) throw new Error('no Delete plan button');
    await user.click(deleteButton);
    const dialog = await screen.findByRole('dialog', { name: /^Delete .*’s family plan\?$/ });
    expect(dialog).toHaveTextContent(
      'The family’s budget and every group, category and jar budget in it go, for everyone in the family. Transactions, jars and the money in them stay, and anyone in the family can plan',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Delete plan' }));

    expect(await screen.findByText(/^The family’s .* plan is deleted$/)).toBeInTheDocument();
    expect(sent).toEqual([{ url: `DELETE /api/budget/family?month=${month}`, body: null }]);
    expect(await screen.findByRole('heading', { level: 2 })).toHaveTextContent(
      /^The family’s .* has no budget yet$/,
    );
    expect(screen.getByRole('button', { name: /^Start from/ })).toBeVisible();
  });

  it('lists the family’s spending without a budget in Spent outside the plan, under how its total is planned (I-046)', async () => {
    setScreenWidth(1280);
    useFamilyBudget((asked) => familyMonthWithSpendingOutsideThePlan(asked));
    const user = userEvent.setup();
    renderApp('/budget');

    const plan = await screen.findByRole(
      'region',
      { name: /^How the 60.000.₴ is planned$/ },
      LOADED,
    );
    expect(plan).toHaveTextContent('Home expenses25 000 ₴42%');
    expect(plan).toHaveTextContent('Not planned in a group35 000 ₴58%');
    // I-051: the family's free money, less the 11 460 spent outside the plan
    expect(screen.getByTestId('month-free')).toHaveTextContent('Free 23 540 ₴');
    const outside = screen.getByRole('region', { name: 'Spent outside the plan' });
    expect(outside).toHaveTextContent('11 460 ₴ in categories without a budget');
    const rows = within(outside).getAllByRole('button');
    expect(rows).toHaveLength(2);
    // Their share of the family's month: 33 100 spent
    expect(rows[0]).toHaveTextContent('Food9 860 ₴30%');
    expect(rows[1]).toHaveTextContent('Eating out1 600 ₴5%');
    // A row opens New budget in the family's plan with its category picked
    await user.click(rows[0] ?? outside);
    const dialog = await screen.findByRole('dialog', { name: 'New budget in Daily living' });
    expect(within(dialog).getByRole('radio', { name: 'Food' })).toBeChecked();
  });

  it('has no Spent outside the plan when the family spent only in categories with a budget (I-046)', async () => {
    setScreenWidth(1280);
    useFamilyBudget((asked) => familyMonth(asked));
    renderApp('/budget');

    // The column has drawn: its plan's block is there, Daily living (no budget of its own) as its categories
    const plan = await screen.findByRole(
      'region',
      { name: /^How the 60.000.₴ is planned$/ },
      LOADED,
    );
    const legend = within(plan).getAllByRole('button');
    expect(legend).toHaveLength(3);
    for (const [row, text] of [
      [legend[0], 'Home expenses25 000 ₴42%'],
      [legend[1], 'FoodDaily living14 000 ₴23%'],
      [legend[2], 'Eating outDaily living3 000 ₴5%'],
    ] as const)
      expect(row).toHaveTextContent(text);
    expect(
      screen.queryByRole('region', { name: 'Spent outside the plan' }),
    ).not.toBeInTheDocument();
  });

  it('shows the family’s total kept in dollars in dollars, and what was spent and by whom in hryvnias (I-042)', async () => {
    useFamilyBudget((asked) => {
      const family = familyMonth(asked);
      return {
        ...family,
        month: {
          ...family.month,
          total: 1_500,
          totalCurrency: 'USD',
          totalSpent: 800,
          lineRates: { USD: 41.35 },
        },
      };
    });
    renderApp('/budget');

    expect(await screen.findByTestId('month-left', {}, LOADED)).toHaveTextContent('28 925 ₴');
    const slip = screen.getByRole('region', { name: 'The month' });
    expect(slip).toHaveTextContent('Left of $1 500 ≈ 62 025 ₴');
    // What's left in hryvnias (62 025 − 33 100 ₴) with the dollars under it, and spent in hryvnias
    expect(slip).toHaveTextContent('28 925 ₴≈ $700');
    expect(slip).toHaveTextContent('Spent33 100 ₴');
    expect(screen.getByRole('region', { name: 'Who spent it' })).toHaveTextContent(
      'Andriy27 860 ₴',
    );
  });

  it('changes the family’s plan by your copy of the category', async () => {
    const sent = useFamilyBudget((asked) => familyMonth(asked));
    renderApp('/budget');

    // Food's row in its group's card (the plan's block lists Food too since I-046)
    const daily = await screen.findByRole('region', { name: 'Daily living' }, LOADED);
    await userEvent.click(within(daily).getByRole('button', { name: /^Food/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Food' });
    const field = within(dialog).getByRole('textbox');
    await userEvent.clear(field);
    await userEvent.type(field, '15000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(sent).toEqual([
        { url: '/api/budget/family/categories/c-food', body: { month, amount: 15_000 } },
      ]);
    });
  });

  it('opens everyone’s taxes from the Taxes row, and your own from there (B-035)', async () => {
    useFamilyBudget((asked) => familyMonthWithTaxes(asked));
    server.use(http.get('/api/budget', () => HttpResponse.json(monthWithTaxes(month))));
    const user = userEvent.setup();
    renderApp('/budget');

    await user.click(await screen.findByTestId('budget-taxes', {}, LOADED));
    const dialog = await screen.findByRole('dialog', { name: /taxes$/ });
    const [olena, andriy] = within(dialog).getAllByTestId('member-taxes');
    expect(olena).toHaveTextContent(
      'Olena5 022 ₴Single tax, 5% of 52 000 ₴2 600 ₴Military levy, 1% of 52 000 ₴520 ₴ЄСВ, a month1 902 ₴',
    );
    expect(andriy).toHaveTextContent('Andriy3 000 ₴Single tax, 5% of 18 300 ₴915 ₴');
    expect(dialog).toHaveTextContent('Together8 022 ₴');

    // Only your own can be changed: the same window as in your own budget
    const change = await within(dialog).findByRole('button', { name: 'Change my taxes' });
    await waitFor(() => {
      expect(change).toBeEnabled();
    });
    await user.click(change);
    expect(await screen.findByRole('textbox', { name: /taxes$/ })).toHaveValue('5 022');
    expect(screen.queryByTestId('member-taxes')).not.toBeInTheDocument();
  });

  it('counts no money set aside for taxes as saved (B-054)', async () => {
    useFamilyBudget((asked) => familyMonthWithTaxes(asked));
    server.use(
      http.get('/api/jars', () => HttpResponse.json(JARS_IN_FAMILY)),
      http.get('/api/accounts', () => HttpResponse.json(OVERVIEW_IN_FAMILY)),
    );
    renderApp('/budget');

    const saved = await screen.findByRole('region', { name: 'Saved money' }, LOADED);
    // 26 900 left and 7 900 of income minus expenses, both less the 8 022 to taxes, which aren't in jars to choose
    expect(saved).toHaveTextContent('18 878 ₴left of the budgets');
    expect(saved).toHaveTextContent('−122 ₴income minus expenses and taxes');
    expect(saved).not.toHaveTextContent('in jars already');
    // The slip says the same
    expect(screen.getByTestId('month-left')).toHaveTextContent('18 878 ₴');
  });

  it('has no Change my taxes before your own month is planned: they are saved with it (B-035)', async () => {
    useFamilyBudget((asked) => familyMonthWithTaxes(asked));
    server.use(
      http.get('/api/budget', () =>
        HttpResponse.json({ ...notPlannedMonth(month, null), tax: monthWithTaxes(month).tax }),
      ),
    );
    const user = userEvent.setup();
    const { queryClient } = renderApp('/budget');

    await user.click(await screen.findByTestId('budget-taxes', {}, LOADED));
    const dialog = await screen.findByRole('dialog', { name: /taxes$/ });
    // Your own month has been read, so the button would be there by now
    await waitFor(() => {
      expect(queryClient.getQueryState(monthBudgetQuery(month).queryKey)).toMatchObject({
        status: 'success',
        fetchStatus: 'idle',
      });
    });
    expect(within(dialog).getAllByTestId('member-taxes')).toHaveLength(2);
    expect(
      within(dialog).queryByRole('button', { name: 'Change my taxes' }),
    ).not.toBeInTheDocument();
  });

  it('says when a member typed their taxes by hand, and has no Change my taxes without your own (B-035)', async () => {
    useFamilyBudget((asked) => {
      const family = familyMonthWithTaxes(asked);
      const tax = family.month.tax;
      const andriy = tax?.members?.[1];
      if (!tax || !andriy) return family;
      const members = [{ ...andriy, total: 2_500, byHand: true }];
      return { ...family, month: { ...family.month, tax: { ...tax, total: 2_500, members } } };
    });
    const user = userEvent.setup();
    const { queryClient } = renderApp('/budget');

    await user.click(await screen.findByTestId('budget-taxes', {}, LOADED));
    const dialog = await screen.findByRole('dialog', { name: /taxes$/ });
    await waitFor(() => {
      expect(queryClient.getQueryState(monthBudgetQuery(month).queryKey)).toMatchObject({
        status: 'success',
        fetchStatus: 'idle',
      });
    });
    expect(within(dialog).getByTestId('member-taxes')).toHaveTextContent(
      'Changed by hand. The app’s sum is 3 000 ₴.',
    );
    expect(dialog).not.toHaveTextContent('Together');
    expect(
      within(dialog).queryByRole('button', { name: 'Change my taxes' }),
    ).not.toBeInTheDocument();
  });

  it('shows the family’s income so far against its budget (B-033)', async () => {
    useFamilyBudget((asked) => familyMonth(asked));
    renderApp('/budget');

    expect(await screen.findByTestId('month-income', {}, LOADED)).toHaveTextContent(
      'Income so far: 41 000 ₴ of 60 000 ₴',
    );
  });

  it('puts the family’s saved money into the family’s jars, either way (I-043, B-033)', async () => {
    useFamilyBudget((asked) => familyMonth(asked));
    const posted: unknown[] = [];
    server.use(
      http.get('/api/jars', () => HttpResponse.json(JARS_IN_FAMILY)),
      http.get('/api/accounts', () => HttpResponse.json(OVERVIEW_IN_FAMILY)),
      http.post('/api/jars/saved-money', async ({ request }) => {
        posted.push(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const user = userEvent.setup();
    renderApp('/budget');

    const jars = await screen.findByRole('region', { name: 'Jars' }, LOADED);
    const saved = within(jars).getByRole('region', { name: 'Saved money' });
    // 60 000 − 33 100 left of the family's budget; 41 000 − 33 100 income minus expenses (B-033)
    expect(saved).toHaveTextContent('26 900 ₴left of the budgets');
    expect(saved).toHaveTextContent('7 900 ₴income minus expenses');
    await user.click(within(saved).getByRole('button', { name: 'Put into jars' }));
    const dialog = await screen.findByRole('dialog', { name: /saved money into jars$/ });
    const ways = within(dialog).getAllByRole('radio');
    expect(ways).toHaveLength(2);
    expect(ways[0]).toHaveTextContent('26 900 ₴left of the budgets');
    expect(ways[1]).toHaveTextContent('7 900 ₴income minus expenses');
    await user.click(within(dialog).getByRole('radio', { name: /income minus expenses/ }));
    // Only the family's jars
    expect(
      within(dialog)
        .getAllByRole('textbox')
        .map((box) => box.getAttribute('aria-label')),
    ).toEqual(['Into Apartment', 'Into Italy in September']);
    await user.type(within(dialog).getByRole('textbox', { name: 'Into Apartment' }), '5000');
    await user.click(within(dialog).getByRole('button', { name: /^Put .* into jars$/ }));

    await waitFor(() => {
      expect(posted).toEqual([
        {
          month,
          way: 'Net',
          parts: [
            {
              jarId: expect.any(String) as unknown,
              accountId: expect.any(String) as unknown,
              amount: 5_000,
            },
          ],
          family: true,
        },
      ]);
    });
  });

  it('plans the family’s jars in the family’s month (F-037)', async () => {
    const sent = useFamilyBudget((asked) => familyMonth(asked));
    server.use(
      http.get('/api/jars', () => HttpResponse.json(JARS_IN_FAMILY)),
      http.get('/api/accounts', () => HttpResponse.json(OVERVIEW_IN_FAMILY)),
    );
    renderApp('/budget');

    const jars = await screen.findByRole('region', { name: 'Jars' }, LOADED);
    await userEvent.click(within(jars).getByRole('button', { name: /^Plan a jar for/ }));
    const dialog = await screen.findByRole('dialog', { name: /^Plan a jar for/ });
    expect(
      within(dialog)
        .getAllByRole('radio')
        .map((radio) => radio.textContent),
    ).toEqual(['Apartment', 'Italy in September']);
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Italy in September' }));
    await userEvent.type(within(dialog).getByRole('textbox'), '6000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(sent).toEqual([
        { url: '/api/budget/family/jars/italy', body: { month, amount: 6_000 } },
      ]);
    });
  });

  it('starts the family’s month from its last plan, for everyone', async () => {
    const sent = useFamilyBudget((asked) => familyNotPlanned(asked, shiftMonth(asked, -1)));
    renderApp('/budget');

    expect(await screen.findByRole('heading', { level: 2 }, LOADED)).toHaveTextContent(
      /^The family’s .* has no budget yet$/,
    );
    await userEvent.click(screen.getByRole('button', { name: /^Start from/ }));

    await waitFor(() => {
      expect(sent).toEqual([{ url: '/api/budget/family/start', body: { month, copyLast: true } }]);
    });
  });

  it('starts the family’s month empty with what the family expects to earn together (I-044)', async () => {
    const sent = useFamilyBudget((asked) => familyNotPlanned(asked, null));
    const user = userEvent.setup();
    renderApp('/budget');

    await user.click(await screen.findByRole('button', { name: 'Start empty' }, LOADED));
    const dialog = await screen.findByRole('dialog', { name: /^Plan the family’s / });
    expect(dialog).toHaveTextContent('What the family expects to earn together this month.');
    await user.type(within(dialog).getByRole('textbox', { name: 'Month’s budget' }), '90000');
    await user.click(within(dialog).getByRole('button', { name: /^Start / }));

    await waitFor(() => {
      expect(sent).toEqual([
        { url: '/api/budget/family/start', body: { month, copyLast: false, total: 90_000 } },
      ]);
    });
  });

  it('shows your own plan on Me', async () => {
    useFamilyBudget((asked) => familyMonth(asked));
    localStorage.removeItem(WHO_KEY);
    renderApp('/budget');

    expect(await screen.findByTestId('month-left', {}, LOADED)).toHaveTextContent('18 518 ₴');
    expect(screen.queryByRole('heading', { name: 'Who spent it' })).not.toBeInTheDocument();
  });
});

describe('incomes added to the family’s budget (I-049)', () => {
  beforeEach(() => {
    localStorage.setItem(WHO_KEY, FAMILY);
  });
  afterEach(() => {
    localStorage.removeItem(WHO_KEY);
  });

  it('says how the family’s budget is made, naming only whose an income kept from the family is', async () => {
    useFamilyBudget((asked) => {
      const family = familyMonth(asked);
      return {
        ...family,
        month: {
          ...family.month,
          total: 63_000,
          added: [
            {
              id: 'gift',
              personId: OLENA_ID,
              date: `${asked}-02`,
              category: 'Gifts',
              note: 'From mom',
              amount: 2_000,
              fromJar: false,
            },
            // Andriy's, on a Hidden account: the API sends it without its category and note
            {
              id: 'side',
              personId: ANDRIY_ID,
              date: `${asked}-03`,
              category: null,
              note: null,
              amount: 1_000,
              fromJar: false,
            },
          ],
        },
      };
    });
    renderApp('/budget');

    const figure = await screen.findByTestId('budget-made', {}, LOADED);
    figure.focus();
    const hint = await screen.findByRole('tooltip');
    expect(hint).toHaveTextContent(
      'Planned60 000 ₴Gifts, From mom+ 2 000 ₴Andriy’s income+ 1 000 ₴Budget63 000 ₴',
    );
  });
});

describe('money taken out of jars to spend, in the family’s budget (I-053)', () => {
  beforeEach(() => {
    localStorage.setItem(WHO_KEY, FAMILY);
  });
  afterEach(() => {
    localStorage.removeItem(WHO_KEY);
  });

  it('names a family jar and the reader’s own, and only whose another member’s own jar is', async () => {
    useFamilyBudget((asked) => {
      const family = familyMonth(asked);
      return {
        ...family,
        month: {
          ...family.month,
          total: 63_500,
          added: [
            {
              id: 'sofa',
              personId: ANDRIY_ID,
              date: `${asked}-02`,
              category: null,
              note: null,
              amount: 2_000,
              jar: 'Sofa',
              fromJar: true,
            },
            // Andriy's own jar: the family doesn't see it, so the API sends no name
            {
              id: 'andriys',
              personId: ANDRIY_ID,
              date: `${asked}-03`,
              category: null,
              note: null,
              amount: 1_000,
              fromJar: true,
            },
            {
              id: 'mine',
              personId: OLENA_ID,
              date: `${asked}-04`,
              category: null,
              note: null,
              amount: 500,
              jar: 'Car service',
              fromJar: true,
            },
          ],
        },
      };
    });
    renderApp('/budget');

    const figure = await screen.findByTestId('budget-made', {}, LOADED);
    figure.focus();
    const hint = await screen.findByRole('tooltip');
    expect(hint).toHaveTextContent(
      'Planned60 000 ₴Taken out of Sofa+ 2 000 ₴Taken out of Andriy’s jar+ 1 000 ₴Taken out of Car service+ 500 ₴Budget63 500 ₴',
    );
  });
});

describe('“left” in the quick-add form in a family (F-036, Q-017 point 7)', () => {
  const people = familyOf('Couple')?.members ?? [];

  function renderLeft(categoryId: string, family: ReturnType<typeof familyMonth>) {
    server.use(
      http.get('/api/budget', () => HttpResponse.json(plannedMonth(month))),
      http.get('/api/budget/family', () => HttpResponse.json(family)),
    );
    render(
      <AppProviders queryClient={new QueryClient()} env="test">
        <WhoseMoneyContext.Provider value={whoseOf('me', people, OLENA_ID, () => undefined)}>
          <AmountLeft categoryId={categoryId} amount={500} date={`${month}-05`} adding />
        </WhoseMoneyContext.Provider>
      </AppProviders>,
    );
  }

  it('shows yours and the family’s for a category in both plans', async () => {
    renderLeft('c-food', familyMonth(month));

    const left = await screen.findByText(/for the family/, {}, LOADED);
    expect(left).toHaveTextContent('Food for the family: 4 140 ₴ left, 3 640 ₴ left after this');
    expect(screen.getByTestId('amount-left')).toHaveTextContent(
      'Food, yours: 5 851 ₴ left, 5 351 ₴ left after this',
    );
  });

  it('shows only the family’s for a family category without a budget of yours', async () => {
    renderLeft('c-bills', familyMonth(month));

    const line = await screen.findByTestId('amount-left', {}, LOADED);
    await waitFor(() => {
      expect(line).toHaveTextContent('Bills for the family: 1 360 ₴ left, 860 ₴ left after this');
    });
    expect(line).not.toHaveTextContent('yours');
  });

  it('shows your own as before for a category not in the family’s plan', async () => {
    renderLeft('c-transport', familyMonth(month));

    const line = await screen.findByTestId('amount-left', {}, LOADED);
    expect(line).toHaveTextContent('Transportation: 860 ₴ left, 360 ₴ left after this');
  });
});

describe('“left” in the quick-add form for a budget in dollars (I-041)', () => {
  it('converts a hryvnia expense at today’s rate and shows the left in dollars', async () => {
    server.use(
      http.get('/api/budget', () => HttpResponse.json(monthWithRentInDollars(month))),
      http.get('/api/rates', () =>
        HttpResponse.json({
          date: month,
          status: 'Current',
          rates: [{ currency: 'USD', rate: 41.35 }],
        }),
      ),
    );
    render(
      <AppProviders queryClient={new QueryClient()} env="test">
        <AmountLeft categoryId="c-rent" amount={4_135} currency="UAH" date={`${month}-05`} adding />
      </AppProviders>,
    );

    const line = await screen.findByTestId('amount-left', {}, LOADED);
    await waitFor(() => {
      expect(line).toHaveTextContent('Rent: $150 left, $50 left after this');
    });
  });
});
