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
import type { ToBudgetValue } from './toBudgetData';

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
  start = { on: false, whose: 'Mine' },
  seen = [],
}: {
  amount: number;
  currency?: string;
  date?: string;
  editingId?: string;
  start?: ToBudgetValue;
  seen?: ToBudgetValue[];
}) {
  const [value, setValue] = useState(start);
  return (
    <ToBudget
      amount={amount}
      currency={currency}
      date={date}
      value={value}
      onChange={(next) => {
        seen.push(next);
        setValue(next);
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
    const seen: ToBudgetValue[] = [];
    renderOption({ amount: 1_500, seen });

    const box = await screen.findByRole('checkbox', {}, LOADED);
    expect(box).not.toBeChecked();
    expect(screen.getByTestId('to-budget')).toHaveTextContent(
      /^Add to .+’s budget \(52 000 ₴ → 53 500 ₴\)$/,
    );
    await userEvent.click(box);

    expect(box).toBeChecked();
    expect(seen).toEqual([{ on: true, whose: 'Mine' }]);
    // In a person's month alone there is nothing to choose
    expect(screen.queryByRole('radiogroup', { name: 'Whose budget' })).not.toBeInTheDocument();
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
    renderOption({ amount: 2_500, editingId: 'gift', start: { on: true, whose: 'Mine' } });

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

  it('adds to a budget kept in dollars in dollars', async () => {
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
    renderOption({ amount: 4_135 });

    const option = await screen.findByTestId('to-budget', {}, LOADED);
    expect(await screen.findByText('$1 400', {}, LOADED)).toBeInTheDocument();
    expect(option).toHaveTextContent('($1 300 → $1 400)');
  });

  it('offers Mine / Family once on when the family’s month is planned too', async () => {
    server.use(
      http.get('/api/budget', () => HttpResponse.json(withGift())),
      http.get('/api/budget/family', () => HttpResponse.json(familyMonth(month))),
    );
    const seen: ToBudgetValue[] = [];
    renderOption({ amount: 1_500, seen }, { inFamily: true });

    const box = await screen.findByRole('checkbox', {}, LOADED);
    expect(screen.queryByText('Family')).not.toBeInTheDocument();
    await userEvent.click(box);
    const mine = await screen.findByRole('radio', { name: 'Mine' });
    expect(mine).toBeChecked();
    await userEvent.click(screen.getByText('Family'));

    expect(seen.at(-1)).toEqual({ on: true, whose: 'Family' });
    // The family's budget in the brackets
    expect(screen.getByTestId('to-budget')).toHaveTextContent('(60 000 ₴ → 61 500 ₴)');
  });
});
