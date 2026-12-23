import { QueryClient, useQuery } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { AppProviders } from '../../app/AppProviders';
import { LOADED } from '../../test/render';
import { server } from '../../test/server';
import { familyOf } from '../family/familyViewsFakeApi';
import { OLENA_ID } from '../family/familyTestData';
import { whoseOf, WhoseMoneyContext } from '../family/whose';
import { shiftMonth, thisMonth } from './budget';
import { monthBudgetQuery } from './budgetApi';
import { monthInDollars, notPlannedMonth, plannedMonth } from './budgetTestData';
import { familyMonth } from './familyBudgetTestData';
import { ToBudget } from './ToBudget';

const month = thisMonth();
const day = `${month}-05`;

/** The gift of 2 000 ₴ already added to the 50 000 ₴ planned: the month's budget is 52 000 ₴. */
const withGift = () => ({
  ...plannedMonth(month),
  total: 52_000,
  added: [
    {
      id: 'gift',
      personId: OLENA_ID,
      date: day,
      category: 'Gifts',
      note: 'From mom',
      amount: 2_000,
      fromJar: false,
    },
  ],
});

/** The form's option, its choice kept as the form keeps it; `seen` gets every change. */
function Option({
  amount,
  currency = 'UAH',
  date = day,
  editingId,
  start = false,
  seen = [],
}: {
  amount: number;
  currency?: string;
  date?: string;
  editingId?: string;
  start?: boolean;
  seen?: boolean[];
}) {
  const [on, setOn] = useState(start);
  return (
    <ToBudget
      amount={amount}
      currency={currency}
      date={date}
      on={on}
      onChange={(next) => {
        seen.push(next);
        setOn(next);
      }}
      editingId={editingId}
    />
  );
}

/** Says when the month the form asks for has come, and whether it is planned. */
function Probe({ month: asked }: { month: string }) {
  const { data } = useQuery(monthBudgetQuery(asked));
  return data ? <p>{data.planned ? 'planned' : 'not planned'}</p> : null;
}

function renderOption(
  props: Parameters<typeof Option>[0],
  { inFamily = false, probe }: { inFamily?: boolean; probe?: string } = {},
) {
  const people = familyOf('Couple')?.members ?? [];
  const option = (
    <>
      <Option {...props} />
      {probe && <Probe month={probe} />}
    </>
  );
  render(
    <AppProviders queryClient={new QueryClient()} env="test">
      {inFamily ? (
        <WhoseMoneyContext.Provider value={whoseOf('me', people, OLENA_ID, () => undefined)}>
          {option}
        </WhoseMoneyContext.Provider>
      ) : (
        option
      )}
    </AppProviders>,
  );
}

describe('Add to December’s budget on the income form (I-049)', () => {
  it('is off, with the budget now and with this income in brackets', async () => {
    server.use(http.get('/api/budget', () => HttpResponse.json(withGift())));
    const seen: boolean[] = [];
    renderOption({ amount: 1_500, seen });

    const box = await screen.findByRole('checkbox', {}, LOADED);
    expect(box).not.toBeChecked();
    expect(screen.getByTestId('to-budget')).toHaveTextContent(
      /^Add to .+’s budget \(52 000 ₴ → 53 500 ₴\)$/,
    );
    await userEvent.click(box);

    expect(box).toBeChecked();
    expect(seen).toEqual([true]);
  });

  it('gives only the budget now while no amount is typed', async () => {
    server.use(http.get('/api/budget', () => HttpResponse.json(withGift())));
    renderOption({ amount: 0 });

    expect(await screen.findByTestId('to-budget', {}, LOADED)).toHaveTextContent(
      /budget \(52 000 ₴\)$/,
    );
  });

  it('doesn’t count the income changed twice', async () => {
    server.use(http.get('/api/budget', () => HttpResponse.json(withGift())));
    renderOption({ amount: 2_500, editingId: 'gift', start: true });

    const box = await screen.findByRole('checkbox', {}, LOADED);
    expect(box).toBeChecked();
    expect(screen.getByTestId('to-budget')).toHaveTextContent('(50 000 ₴ → 52 500 ₴)');
  });

  it('isn’t there for a month not planned', async () => {
    const next = shiftMonth(month, 1);
    server.use(
      http.get('/api/budget', ({ request }) =>
        HttpResponse.json(
          notPlannedMonth(new URL(request.url).searchParams.get('month') ?? next, month),
        ),
      ),
    );
    renderOption({ amount: 1_500, date: `${next}-05` }, { probe: next });

    // The month came, and it isn't planned: nothing to add to
    expect(await screen.findByText('not planned', {}, LOADED)).toBeInTheDocument();
    expect(screen.queryByTestId('to-budget')).not.toBeInTheDocument();
  });

  it('adds an income in dollars at the NBU rate of its day', async () => {
    server.use(
      http.get('/api/budget', () => HttpResponse.json(plannedMonth(month))),
      http.get('/api/rates', () =>
        HttpResponse.json({
          date: day,
          status: 'Current',
          rates: [{ currency: 'USD', rate: 45.53 }],
        }),
      ),
    );
    renderOption({ amount: 50, currency: 'USD' });

    const option = await screen.findByTestId('to-budget', {}, LOADED);
    expect(await screen.findByText('52 277 ₴', {}, LOADED)).toBeInTheDocument();
    expect(option).toHaveTextContent('(50 000 ₴ → 52 277 ₴)');
    expect(option).not.toHaveTextContent('NBU');
    await userEvent.click(screen.getByRole('checkbox'));

    expect(option).toHaveTextContent(/≈ 2 277 ₴ at the NBU rate of 5 \w+$/);
  });

  it('adds dollars to a budget kept in dollars in dollars', async () => {
    server.use(
      http.get('/api/budget', () => HttpResponse.json(monthInDollars(month))),
      http.get('/api/rates', () =>
        HttpResponse.json({
          date: day,
          status: 'Current',
          rates: [{ currency: 'USD', rate: 41.35 }],
        }),
      ),
    );
    renderOption({ amount: 100, currency: 'USD', start: true });

    const option = await screen.findByTestId('to-budget', {}, LOADED);
    expect(await screen.findByText('$1 400', {}, LOADED)).toBeInTheDocument();
    expect(option).toHaveTextContent('($1 300 → $1 400)');
    expect(option).not.toHaveTextContent('NBU');
  });

  it('sums hryvnias added to a budget kept in dollars in hryvnias, each part on its own (I-060)', async () => {
    server.use(
      http.get('/api/budget', () => HttpResponse.json(monthInDollars(month))),
      http.get('/api/rates', () =>
        HttpResponse.json({
          date: day,
          status: 'Current',
          rates: [{ currency: 'USD', rate: 41.35 }],
        }),
      ),
    );
    renderOption({ amount: 2_000, start: true });

    // $1 300 at today's 41.35 is 53 755 ₴; the gift is in hryvnias already, so no rate line
    const option = await screen.findByTestId('to-budget', {}, LOADED);
    expect(await screen.findByText('55 755 ₴', {}, LOADED)).toBeInTheDocument();
    expect(option).toHaveTextContent('(53 755 ₴ → 55 755 ₴)');
    expect(option).not.toHaveTextContent('NBU');
  });

  it('sums a dollar budget with hryvnias added before in hryvnias, a dollar income too (I-060)', async () => {
    // $1 300 planned and a 2 000 ₴ gift added before: the API sums them in hryvnias
    server.use(
      http.get('/api/budget', () =>
        HttpResponse.json({
          ...monthInDollars(month),
          total: 55_755,
          totalCurrency: null,
          totalSpent: null,
          plannedTotal: 1_300,
          plannedCurrency: 'USD',
          added: [
            {
              id: 'gift',
              personId: OLENA_ID,
              date: day,
              category: 'Gifts',
              note: null,
              amount: 2_000,
              fromJar: false,
              currency: 'UAH',
              original: 2_000,
              inMonth: 2_000,
            },
          ],
        }),
      ),
      http.get('/api/rates', () =>
        HttpResponse.json({
          date: day,
          status: 'Current',
          rates: [{ currency: 'USD', rate: 41.5 }],
        }),
      ),
    );
    renderOption({ amount: 100, currency: 'USD', start: true });

    // A $100 bonus at its day's 41.5 is 4 150 ₴
    const option = await screen.findByTestId('to-budget', {}, LOADED);
    expect(await screen.findByText('59 905 ₴', {}, LOADED)).toBeInTheDocument();
    expect(option).toHaveTextContent('(55 755 ₴ → 59 905 ₴)');
    expect(option).toHaveTextContent(/≈ 4 150 ₴ at the NBU rate of 5 \w+$/);
  });

  it('sums the budget in dollars again once the one hryvnia part is changed to dollars (I-060)', async () => {
    // $1 300 planned, a $100 bonus and a 2 000 ₴ gift: the API sums them in hryvnias
    const part = (id: string, currency: string, original: number, inMonth: number) => ({
      id,
      personId: OLENA_ID,
      date: day,
      category: 'Gifts',
      note: null,
      amount: inMonth,
      fromJar: false,
      currency,
      original,
      inMonth,
    });
    server.use(
      http.get('/api/budget', () =>
        HttpResponse.json({
          ...monthInDollars(month),
          total: 53_755 + 4_150 + 2_000,
          totalCurrency: null,
          totalSpent: null,
          plannedTotal: 1_300,
          plannedCurrency: 'USD',
          added: [part('bonus', 'USD', 100, 4_150), part('gift', 'UAH', 2_000, 2_000)],
        }),
      ),
      http.get('/api/rates', () =>
        HttpResponse.json({
          date: day,
          status: 'Current',
          rates: [{ currency: 'USD', rate: 41.5 }],
        }),
      ),
    );
    // The gift changed to $50: every part is in dollars, so the sum is in dollars, the bonus as it came
    renderOption({ amount: 50, currency: 'USD', editingId: 'gift', start: true });

    const option = await screen.findByTestId('to-budget', {}, LOADED);
    expect(await screen.findByText('$1 450', {}, LOADED)).toBeInTheDocument();
    expect(option).toHaveTextContent('($1 400 → $1 450)');
  });

  it('raises both budgets when the family’s month is planned too, saying what each becomes (I-053)', async () => {
    server.use(
      http.get('/api/budget', () => HttpResponse.json(withGift())),
      http.get('/api/budget/family', () => HttpResponse.json(familyMonth(month))),
    );
    const seen: boolean[] = [];
    renderOption({ amount: 1_500, seen }, { inFamily: true });

    const box = await screen.findByRole('checkbox', { name: /^Add to \w+’s budgets/ }, LOADED);
    expect(screen.getByTestId('raise-mine')).toHaveTextContent('Yours (52 000 ₴ → 53 500 ₴)');
    expect(screen.getByTestId('raise-family')).toHaveTextContent(
      'The family’s (60 000 ₴ → 61 500 ₴)',
    );
    await userEvent.click(box);

    expect(seen).toEqual([true]);
    // Nothing to choose: both are raised
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('raises only the family’s budget while the person’s own month isn’t planned (I-053)', async () => {
    server.use(
      http.get('/api/budget', () => HttpResponse.json(notPlannedMonth(month, null))),
      http.get('/api/budget/family', () => HttpResponse.json(familyMonth(month))),
    );
    renderOption({ amount: 1_500 }, { inFamily: true });

    expect(await screen.findByTestId('to-budget', {}, LOADED)).toHaveTextContent(
      /^Add to .+’s budget \(60 000 ₴ → 61 500 ₴\)$/,
    );
  });
});
