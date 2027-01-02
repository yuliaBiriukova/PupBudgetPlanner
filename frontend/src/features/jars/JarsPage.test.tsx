import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { drawnAfter, gate, LOADED, renderApp } from '../../test/render';
import { TAX_SETTINGS, TAXES_JAR } from '../taxes/taxesTestData';
import { setScreenWidth } from '../../test/screen';
import { server } from '../../test/server';
import { accountsQuery } from '../accounts/accountsApi';
import { plannedMonth } from '../budget/budgetTestData';
import { familyMonth } from '../budget/familyBudgetTestData';
import { familyOf } from '../family/familyViewsFakeApi';
import {
  JARS,
  JARS_IN_FAMILY,
  OVERVIEW_IN_FAMILY,
  OVERVIEW_WITH_JARS,
  TOTAL_IN_FAMILY,
  TOTAL_WITH_JARS,
} from './jarsTestData';
import { jarsKey } from './jarsApi';

/** A jar on the shelf, by the start of its name. */
async function tileOf(name: string) {
  const tile = (await screen.findAllByTestId('jar-tile', {}, LOADED)).find((item) =>
    item.textContent.startsWith(name),
  );
  if (!tile) throw new Error(`No jar ${name}`);
  return tile;
}

/** The API with Olena's jars and accounts; keeps what the page sends. */
function jarsServer() {
  const sent: { url: string; body: unknown }[] = [];
  server.use(
    http.get('/api/jars', () => HttpResponse.json(JARS)),
    http.get('/api/accounts', () => HttpResponse.json(OVERVIEW_WITH_JARS)),
    http.get('/api/accounts/total', () => HttpResponse.json(TOTAL_WITH_JARS)),
    http.get('/api/rates', () =>
      HttpResponse.json({
        date: '2026-11-17',
        status: 'Current',
        rates: [{ currency: 'USD', rate: 41.35 }],
      }),
    ),
    http.post('/api/jars/:id/moves', async ({ request, params }) => {
      sent.push({ url: `/api/jars/${String(params.id)}/moves`, body: await request.json() });
      return HttpResponse.json(JARS.find((jar) => jar.id === params.id));
    }),
    http.post('/api/jars/:id/close', ({ params }) => {
      sent.push({ url: `/api/jars/${String(params.id)}/close`, body: null });
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return sent;
}

beforeEach(() => {
  setScreenWidth(1440);
  document.cookie = 'XSRF-TOKEN=token-from-the-api; path=/';
});

afterEach(() => {
  document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
});

/** The jars' names in the order they stand on the shelf. */
const shelf = () =>
  screen.getAllByTestId('jar-tile').map((tile) => /^[A-Za-z ]+/.exec(tile.textContent)?.[0]);

describe('the order of the jars (I-056)', () => {
  it('moves the focused jar with Shift and an arrow key, says where it is, and keeps the order', async () => {
    jarsServer();
    let order = JARS.map((jar) => jar.id);
    const asked: string[][] = [];
    server.use(
      http.get('/api/jars', () =>
        HttpResponse.json(order.map((id) => JARS.find((jar) => jar.id === id))),
      ),
      http.put('/api/jars/order', async ({ request }) => {
        ({ jarIds: order } = (await request.json()) as { jarIds: string[] });
        asked.push(order);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const user = userEvent.setup();
    renderApp('/jars');

    const car = await tileOf('Car');
    car.focus();
    // The first jar has nowhere to go
    await user.keyboard('{Shift>}{ArrowLeft}{/Shift}');
    expect(shelf()[0]).toBe('Car');
    await user.keyboard('{Shift>}{ArrowRight}{ArrowRight}{/Shift}');

    await waitFor(() => {
      expect(shelf()).toEqual([
        'Apartment',
        'Summer in the Carpathians',
        'Car',
        'Dollar cushion',
        'New laptop',
      ]);
    });
    expect(await tileOf('Car')).toHaveFocus();
    expect(screen.getByText('Car, place 3 of 5')).toBeInTheDocument();
    await waitFor(() => {
      expect(asked).toEqual([
        ['apartment', 'car', 'carpathians', 'cushion', 'laptop'],
        ['apartment', 'carpathians', 'car', 'cushion', 'laptop'],
      ]);
    });
  });

  it('says when the order couldn’t be saved, and puts the jars back', async () => {
    jarsServer();
    let answer: (() => void) | undefined;
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.put('/api/jars/order', async () => {
        await answered;
        return new HttpResponse(null, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderApp('/jars');

    (await tileOf('Car')).focus();
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}');
    await waitFor(() => {
      expect(shelf().slice(0, 2)).toEqual(['Apartment', 'Car']);
    });
    answer?.();

    expect(
      await screen.findByText(
        'Couldn’t save the order of the jars. Check the connection and try again.',
      ),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(shelf().slice(0, 2)).toEqual(['Car', 'Apartment']);
    });
  });

  it('shows the order the server has when a jar held meanwhile is put back', async () => {
    // jsdom has no layout: with no height the pointer is at the page's edge, and the page scrolls under the jar
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 1024, 768),
    );
    // jsdom has no animations either
    HTMLElement.prototype.animate = vi.fn();
    onTestFinished(() => {
      vi.restoreAllMocks();
      Reflect.deleteProperty(HTMLElement.prototype, 'animate');
    });
    jarsServer();
    let order = JARS.map((jar) => jar.id);
    server.use(
      http.get('/api/jars', () =>
        HttpResponse.json(order.map((id) => JARS.find((jar) => jar.id === id))),
      ),
    );
    const { queryClient } = renderApp('/jars');

    const car = await tileOf('Car');
    fireEvent.pointerDown(car, {
      button: 0,
      pointerId: 1,
      pointerType: 'mouse',
      clientY: 300,
    });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 20, clientY: 300 });
    expect(car.closest('li')).toHaveAttribute('data-held', 'true');

    // Moved on another device
    order = order.toReversed();
    await act(() => queryClient.invalidateQueries({ queryKey: ['jars'] }));
    // Time for the drag's own frames, which must not move the jar: the pointer stands still
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 20, clientY: 300 });

    await waitFor(() => {
      expect(shelf()[0]).toBe('New laptop');
    });
    const first = (await tileOf('New laptop')).closest('li');
    expect(first).toHaveStyle({ order: 0 });
  });
});

describe('the Jars page', () => {
  it('shows what is set aside and free, each jar on the shelf, and where the jar money lies', async () => {
    jarsServer();
    renderApp('/jars');

    expect(await screen.findByTestId('jars-set-aside', {}, LOADED)).toHaveTextContent('339 890 ₴');
    expect(screen.getByTestId('jars-free')).toHaveTextContent(/^\d/);
    const tiles = await screen.findAllByTestId('jar-tile');
    expect(tiles.map((tile) => tile.textContent.replace(/\s/g, ' '))).toEqual([
      'Car138 000 ₴34% of 400 000 ₴',
      'Apartment100 000 ₴8% of 1 200 000 ₴',
      'Summer in the Carpathians12 000 ₴30% of 40 000 ₴',
      'Dollar cushion$1 40046% of $3 000',
      'New laptop32 000 ₴Goal reached',
    ]);
    const mono = screen
      .getAllByTestId('jar-money-account')
      .find((row) => row.textContent.startsWith('Mono black'));
    expect(mono).toHaveTextContent('New laptop 32 000 ₴');
    expect(mono).toHaveTextContent('1 789 ₴ of jar money spent');
  });

  it('opens a jar with its pace, this month’s plan and its history, folded', async () => {
    // The pace counts the months from today's to the goal's (Dec 2027): on a fixed day, so it doesn't change with the
    // month the tests run in (B-030). Only Date is faked: the page's timers run as usual.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-15T12:00:00'));
    onTestFinished(() => {
      vi.useRealTimers();
    });
    jarsServer();
    renderApp('/jars');

    await userEvent.click(await tileOf('Car'));
    const dialog = await screen.findByRole('dialog', { name: 'Car' });
    expect(dialog).toHaveTextContent('262 000 ₴ to go');
    // 262 000 ₴ to go over 14 months, November 2026 to December 2027 both counted
    expect(dialog).toHaveTextContent('Save 18 715 ₴ a month to make it by Dec 2027');
    expect(dialog).toHaveTextContent('plan: 0 ₴ of 15 000 ₴ set aside');
    expect(dialog).toHaveTextContent('A used Škoda Octavia, about 2019');
    const history = within(dialog).getByRole('button', { name: /^History/ });
    expect(history).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(history);
    expect(within(dialog).getByText('Taken out to Mono black')).toBeVisible();
  });

  it('puts money in from the account with the most free money, saying when it would be money already spent', async () => {
    const sent = jarsServer();
    renderApp('/jars');

    await userEvent.click(await screen.findByRole('button', { name: 'Put in Car' }, LOADED));
    const dialog = await screen.findByRole('dialog', { name: 'Put into Car' });
    // The deposit has 30 000 ₴ free, Privat 784 ₴, Mono black none
    const from = within(dialog).getByRole('button', { name: /^From:/ });
    await waitFor(() => {
      expect(from).toHaveTextContent('Deposit for the new apartment');
    });
    expect(from).toHaveTextContent('30 000 ₴ free');
    await userEvent.type(within(dialog).getByLabelText('Amount'), '35000');
    expect(dialog).toHaveTextContent(
      'Deposit for the new apartment has 30 000 ₴ free. The rest would be money already spent.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: /^Put in 35.000/ }));

    await waitFor(() => {
      expect(sent).toEqual([
        {
          url: '/api/jars/car/moves',
          body: {
            action: 'In',
            accountId: 'deposit',
            amount: 35_000,
            toJarId: null,
            notCounted: false,
            toBudget: false,
          },
        },
      ]);
    });
  });

  it('shows a Taxes jar whose money has no account, and takes nothing out of it (B-050)', async () => {
    jarsServer();
    server.use(
      http.get('/api/jars', () => HttpResponse.json([{ ...TAXES_JAR, places: [] }])),
      http.get('/api/taxes', () => HttpResponse.json(TAX_SETTINGS)),
    );
    renderApp('/jars');

    await userEvent.click(await tileOf('Taxes'));
    const dialog = await screen.findByRole('dialog', { name: 'Taxes' });
    expect(dialog).toHaveTextContent('14 382 ₴');
    expect(dialog).not.toHaveTextContent('Where it is');
    expect(within(dialog).getByRole('button', { name: 'Take out' })).toBeDisabled();
  });

  it('doesn’t offer the Taxes jar to move money into, as the app fills it (B-051)', async () => {
    jarsServer();
    server.use(
      http.get('/api/jars', () =>
        HttpResponse.json([TAXES_JAR, ...JARS.filter((jar) => ['car', 'laptop'].includes(jar.id))]),
      ),
    );
    renderApp('/jars');

    await userEvent.click(await screen.findByRole('button', { name: 'Put in Car' }, LOADED));
    const dialog = await screen.findByRole('dialog', { name: 'Put into Car' });
    await userEvent.click(within(dialog).getByRole('radio', { name: 'To a jar' }));
    // The other jar is the one it starts with
    expect(await within(dialog).findByRole('button', { name: /New laptop/ })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /Taxes/ })).toBeNull();
  });

  it('only takes money out of the Taxes jar by hand (B-051)', async () => {
    jarsServer();
    server.use(
      http.get('/api/jars', () => HttpResponse.json([TAXES_JAR, ...JARS])),
      http.get('/api/taxes', () => HttpResponse.json(TAX_SETTINGS)),
    );
    renderApp('/jars');

    await userEvent.click(await screen.findByRole('button', { name: /^Taxes/ }, LOADED));
    const jar = await screen.findByRole('dialog', { name: 'Taxes' });
    await userEvent.click(await within(jar).findByRole('button', { name: 'Take out' }));
    const dialog = await screen.findByRole('dialog', { name: 'Take out of Taxes' });
    expect(await within(dialog).findByLabelText('Amount')).toBeInTheDocument();
    expect(within(dialog).queryByRole('radio', { name: 'Put in' })).toBeNull();
    expect(within(dialog).queryByRole('radio', { name: 'To a jar' })).toBeNull();
  });

  it('puts the money in once when Enter is pressed again while it is being saved (B-049)', async () => {
    jarsServer();
    const answer = gate();
    let asked = 0;
    server.use(
      http.post('/api/jars/:id/moves', async () => {
        asked += 1;
        await answer.opened;
        return HttpResponse.json(JARS.find((jar) => jar.id === 'car'));
      }),
    );
    renderApp('/jars');

    await userEvent.click(await screen.findByRole('button', { name: 'Put in Car' }, LOADED));
    const dialog = await screen.findByRole('dialog', { name: 'Put into Car' });
    await within(dialog).findByRole('button', { name: /^From:/ });
    await userEvent.type(within(dialog).getByLabelText('Amount'), '100{Enter}');
    await waitFor(() => {
      expect(asked).toBe(1);
    });
    await userEvent.type(within(dialog).getByLabelText('Amount'), '{Enter}');
    answer.open();

    await waitFor(() => {
      expect(dialog).not.toBeInTheDocument();
    });
    expect(asked).toBe(1);
  });

  it('says nothing of money already spent while what was put in is being saved (B-047)', async () => {
    jarsServer();
    // After the save the accounts come at once, the jars only when let through
    const jars = gate();
    let saved = false;
    server.use(
      http.get('/api/accounts', () =>
        HttpResponse.json({
          ...OVERVIEW_WITH_JARS,
          accounts: OVERVIEW_WITH_JARS.accounts.map((account) =>
            saved && account.id === 'deposit'
              ? { ...account, inJars: account.inJars + 20_000 }
              : account,
          ),
        }),
      ),
      http.get('/api/jars', async () => {
        if (saved) await jars.opened;
        return HttpResponse.json(JARS);
      }),
      http.post('/api/jars/:id/moves', () => {
        saved = true;
        return HttpResponse.json(JARS.find((jar) => jar.id === 'car'));
      }),
    );
    const { queryClient } = renderApp('/jars');

    await userEvent.click(await screen.findByRole('button', { name: 'Put in Car' }, LOADED));
    const dialog = await screen.findByRole('dialog', { name: 'Put into Car' });
    const from = within(dialog).getByRole('button', { name: /^From:/ });
    await waitFor(() => {
      expect(from).toHaveTextContent('30 000 ₴ free');
    });
    await userEvent.type(within(dialog).getByLabelText('Amount'), '20000');
    const before = queryClient.getQueryState(accountsQuery.queryKey)?.dataUpdatedAt ?? 0;
    await userEvent.click(within(dialog).getByRole('button', { name: /^Put in 20.000/ }));
    await drawnAfter(
      () => (queryClient.getQueryState(accountsQuery.queryKey)?.dataUpdatedAt ?? 0) > before,
    );

    expect(from).toHaveTextContent('30 000 ₴ free');
    expect(dialog).not.toHaveTextContent('already spent');
    jars.open();
    await waitFor(() => {
      expect(dialog).not.toBeInTheDocument();
    });
  });

  it('checks against the fresh figures again when what was put in couldn’t be saved (B-047)', async () => {
    jarsServer();
    let asked = false;
    server.use(
      // Something else took 20 000 ₴ of the deposit meanwhile
      http.get('/api/accounts', () =>
        HttpResponse.json({
          ...OVERVIEW_WITH_JARS,
          accounts: OVERVIEW_WITH_JARS.accounts.map((account) =>
            asked && account.id === 'deposit'
              ? { ...account, inJars: account.inJars + 20_000 }
              : account,
          ),
        }),
      ),
      http.post('/api/jars/:id/moves', () => {
        asked = true;
        return new HttpResponse(null, { status: 500 });
      }),
    );
    renderApp('/jars');

    await userEvent.click(await screen.findByRole('button', { name: 'Put in Car' }, LOADED));
    const dialog = await screen.findByRole('dialog', { name: 'Put into Car' });
    const from = within(dialog).getByRole('button', { name: /^From:/ });
    await waitFor(() => {
      expect(from).toHaveTextContent('30 000 ₴ free');
    });
    await userEvent.type(within(dialog).getByLabelText('Amount'), '20000');
    await userEvent.click(within(dialog).getByRole('button', { name: /^Put in 20.000/ }));

    await waitFor(() => {
      expect(from).toHaveTextContent('10 000 ₴ free');
    });
    expect(dialog).toHaveTextContent('The rest would be money already spent.');
  });

  it('says nothing is missing in the jar while what was taken out is being saved (B-047)', async () => {
    jarsServer();
    // After the save the jars come at once, the accounts only when let through
    const accounts = gate();
    let saved = false;
    server.use(
      http.get('/api/budget', ({ request }) => {
        const planned = plannedMonth(new URL(request.url).searchParams.get('month') ?? '');
        return HttpResponse.json(saved ? { ...planned, total: 150_000 } : planned);
      }),
      http.get('/api/accounts', async () => {
        if (saved) await accounts.opened;
        return HttpResponse.json(OVERVIEW_WITH_JARS);
      }),
      http.get('/api/jars', () =>
        HttpResponse.json(
          JARS.map((jar) =>
            saved && jar.id === 'car'
              ? {
                  ...jar,
                  places: jar.places.map((place) =>
                    place.accountId === 'deposit'
                      ? { ...place, amount: 20_000, accountAmount: 20_000 }
                      : place,
                  ),
                }
              : jar,
          ),
        ),
      ),
      http.post('/api/jars/:id/moves', () => {
        saved = true;
        return HttpResponse.json(JARS.find((jar) => jar.id === 'car'));
      }),
    );
    const { queryClient } = renderApp('/jars');

    await userEvent.click(await tileOf('Car'));
    const jar = await screen.findByRole('dialog', { name: 'Car' });
    await userEvent.click(within(jar).getByRole('button', { name: 'Take out' }));
    const dialog = await screen.findByRole('dialog', { name: 'Take out of Car' });
    await userEvent.type(within(dialog).getByLabelText('Amount'), '100000');
    const raise = await within(dialog).findByTestId('take-out-to-budget');
    expect(raise).toHaveTextContent('(50 000 ₴ → 150 000 ₴)');
    const before = queryClient.getQueryState(jarsKey)?.dataUpdatedAt ?? 0;
    await userEvent.click(within(dialog).getByRole('button', { name: /^Take out 100.000/ }));
    await drawnAfter(() => (queryClient.getQueryState(jarsKey)?.dataUpdatedAt ?? 0) > before);

    expect(within(dialog).getByRole('button', { name: /^Back to:/ })).toHaveTextContent(
      '120 000 ₴ in the jar',
    );
    expect(dialog).not.toHaveTextContent('Only');
    expect(raise).toHaveTextContent('(50 000 ₴ → 150 000 ₴)');
    accounts.open();
    await waitFor(() => {
      expect(dialog).not.toBeInTheDocument();
    });
  });

  it('leaves no timer behind when the page closes while the jar still fills (B-040)', async () => {
    jarsServer();
    const started = vi.spyOn(window, 'setTimeout');
    const stopped = vi.spyOn(window, 'clearTimeout');
    const { unmount } = renderApp('/jars');

    await userEvent.click(await screen.findByRole('button', { name: 'Put in Car' }, LOADED));
    const dialog = await screen.findByRole('dialog', { name: 'Put into Car' });
    await userEvent.type(within(dialog).getByLabelText('Amount'), '100');
    await userEvent.click(within(dialog).getByRole('button', { name: /^Put in 100/ }));
    await waitFor(async () => {
      expect((await tileOf('Car')).querySelector('[data-fresh]')).toBeInTheDocument();
    });
    // The timer that ends the filling (FRESH_MS)
    const filling = started.mock.results[started.mock.calls.findIndex(([, ms]) => ms === 1700)];
    expect(filling).toBeDefined();
    unmount();

    expect(stopped).toHaveBeenCalledWith(filling?.value);
  });

  it('takes money out to spend, added to the month’s budget only when asked to (I-053)', async () => {
    const sent = jarsServer();
    server.use(
      http.get('/api/budget', ({ request }) =>
        HttpResponse.json(plannedMonth(new URL(request.url).searchParams.get('month') ?? '')),
      ),
    );
    renderApp('/jars');

    await userEvent.click(await tileOf('Car'));
    const jar = await screen.findByRole('dialog', { name: 'Car' });
    await userEvent.click(within(jar).getByRole('button', { name: 'Take out' }));
    const dialog = await screen.findByRole('dialog', { name: 'Take out of Car' });
    await userEvent.type(within(dialog).getByLabelText('Amount'), '5000');
    const box = await within(dialog).findByRole('checkbox', { name: /^Add to \w+’s budget/ });
    expect(box).not.toBeChecked();
    expect(within(dialog).getByTestId('take-out-to-budget')).toHaveTextContent(
      '(50 000 ₴ → 55 000 ₴)',
    );
    await userEvent.click(box);
    await userEvent.click(within(dialog).getByRole('button', { name: /^Take out 5.000/ }));

    await waitFor(() => {
      expect(sent).toMatchObject([
        { url: '/api/jars/car/moves', body: { action: 'Out', amount: 5_000, toBudget: true } },
      ]);
    });
  });

  it('says in the history which month’s budget money taken out to spend was added to (I-053)', async () => {
    jarsServer();
    server.use(
      http.get('/api/jars', () =>
        HttpResponse.json(
          JARS.map((jar) =>
            jar.id === 'car'
              ? {
                  ...jar,
                  history: jar.history.map((line) =>
                    line.kind === 'TakeOut' ? { ...line, month: '2026-10' } : line,
                  ),
                }
              : jar,
          ),
        ),
      ),
    );
    renderApp('/jars');

    await userEvent.click(await tileOf('Car'));
    const dialog = await screen.findByRole('dialog', { name: 'Car' });
    await userEvent.click(within(dialog).getByRole('button', { name: /^History/ }));
    expect(
      within(dialog).getByText('Taken out to Mono black, added to October’s budget'),
    ).toBeVisible();
  });

  it('puts money in that the month’s budget leaves out only when asked to (B-045)', async () => {
    const sent = jarsServer();
    renderApp('/jars');

    await tileOf('Car');
    await userEvent.click(screen.getByRole('button', { name: 'Put in Car' }));
    const dialog = await screen.findByRole('dialog', { name: 'Put into Car' });
    const box = await within(dialog).findByRole('checkbox', {
      name: /^Don’t count in \w+’s budget$/,
    });
    expect(box).not.toBeChecked();
    await userEvent.type(within(dialog).getByLabelText('Amount'), '5000');
    await userEvent.click(box);
    await userEvent.click(within(dialog).getByRole('button', { name: /^Put in 5.000/ }));

    await waitFor(() => {
      expect(sent).toMatchObject([
        { url: '/api/jars/car/moves', body: { action: 'In', amount: 5_000, notCounted: true } },
      ]);
    });
  });

  it('leaves money already in a jar out of its month’s budget, from the history (B-045)', async () => {
    jarsServer();
    let left: string[] = [];
    const asked: unknown[] = [];
    server.use(
      http.get('/api/jars', () =>
        HttpResponse.json(
          JARS.map((jar) => ({
            ...jar,
            history: jar.history.map((line) => ({ ...line, notCounted: left.includes(line.id) })),
          })),
        ),
      ),
      http.put('/api/jars/:id/moves/:moveId', async ({ request, params }) => {
        const body = (await request.json()) as { notCounted: boolean };
        asked.push({ ...params, ...body });
        left = body.notCounted ? [String(params.moveId)] : [];
        return HttpResponse.json(JARS[0]);
      }),
    );
    renderApp('/jars');

    await userEvent.click(await tileOf('Car'));
    const dialog = await screen.findByRole('dialog', { name: 'Car' });
    await userEvent.click(within(dialog).getByRole('button', { name: /^History/ }));
    // Only money put in has the choice
    expect(
      within(dialog)
        .getByText(/^Taken out to Mono black/)
        .closest('button'),
    ).toBeNull();
    const line = within(dialog).getByRole('button', { name: /^Put in from Mono black.*12.000/ });
    await userEvent.click(line);
    const box = within(dialog).getByRole('checkbox', { name: 'Don’t count in October’s budget' });
    expect(box).not.toBeChecked();

    await userEvent.click(box);
    await waitFor(() => {
      expect(asked).toEqual([{ id: 'car', moveId: 'm5', notCounted: true }]);
    });
    await waitFor(() => {
      expect(box).toBeChecked();
    });
    // The line itself stays as it was (I-063)
    expect(line).toHaveTextContent(/^Put in from Mono black\d/);
  });

  it('says so when the choice in the history couldn’t be saved, and puts the box back (B-045)', async () => {
    jarsServer();
    server.use(
      http.put('/api/jars/:id/moves/:moveId', () => new HttpResponse(null, { status: 500 })),
    );
    renderApp('/jars');

    await userEvent.click(await tileOf('Car'));
    const dialog = await screen.findByRole('dialog', { name: 'Car' });
    await userEvent.click(within(dialog).getByRole('button', { name: /^History/ }));
    await userEvent.click(
      within(dialog).getByRole('button', { name: /^Put in from Mono black.*12.000/ }),
    );
    const box = within(dialog).getByRole('checkbox', { name: 'Don’t count in October’s budget' });
    await userEvent.click(box);

    expect(await screen.findByText(/^Couldn’t change the jar’s history/)).toBeVisible();
    await waitFor(() => {
      expect(box).not.toBeChecked();
    });
  });

  it('closes a reached jar after asking, saying its money becomes free', async () => {
    const sent = jarsServer();
    renderApp('/jars');

    await userEvent.click(await tileOf('New laptop'));
    const dialog = await screen.findByRole('dialog', { name: 'New laptop' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close jar' }));
    const confirm = await screen.findByRole('dialog', { name: 'Close New laptop?' });
    expect(confirm).toHaveTextContent('The 32 000 ₴ in it becomes free to spend on its accounts.');
    await userEvent.click(within(confirm).getByRole('button', { name: 'Close jar' }));

    await waitFor(() => {
      expect(sent).toEqual([{ url: '/api/jars/laptop/close', body: null }]);
    });
  });

  it('draws a jar with nothing in it empty, with or without a goal (owner’s review of PR #116)', async () => {
    jarsServer();
    const empty = (id: string, goal: number | null) => ({
      ...JARS[0],
      id,
      name: id,
      goal,
      saved: 0,
      places: [],
      history: [],
    });
    server.use(
      http.get('/api/jars', () =>
        HttpResponse.json([empty('Oil change', 25_000), empty('Rainy day', null), JARS[0]]),
      ),
    );
    renderApp('/jars');

    expect((await tileOf('Oil change')).querySelector('[data-empty]')).not.toBeNull();
    expect((await tileOf('Rainy day')).querySelector('[data-empty]')).not.toBeNull();
    expect((await tileOf('Car')).querySelector('[data-empty]')).toBeNull();
  });
});

/** Olena in a family with Andriy, with the family's two jars first (F-037); keeps what the page sends. */
function familyJarsServer() {
  const sent = jarsServer();
  server.use(
    http.get('/api/family', () => HttpResponse.json(familyOf('Couple'))),
    http.get('/api/jars', () => HttpResponse.json(JARS_IN_FAMILY)),
    // The menu's budget reminder asks for the family's month too
    http.get('/api/budget/family', () => new HttpResponse(null, { status: 503 })),
    http.get('/api/accounts', () => HttpResponse.json(OVERVIEW_IN_FAMILY)),
    http.get('/api/accounts/total', () => HttpResponse.json(TOTAL_IN_FAMILY)),
    http.post('/api/jars', async ({ request }) => {
      const body = (await request.json()) as { name: string };
      sent.push({ url: '/api/jars', body });
      return HttpResponse.json({ ...JARS[0], id: 'new', name: body.name });
    }),
    http.put('/api/jars/:id', async ({ request, params }) => {
      sent.push({ url: `/api/jars/${String(params.id)}`, body: await request.json() });
      return HttpResponse.json(JARS_IN_FAMILY.find((jar) => jar.id === params.id));
    }),
    http.post('/api/jars/:id/share', ({ params }) => {
      sent.push({ url: `/api/jars/${String(params.id)}/share`, body: null });
      return HttpResponse.json(JARS_IN_FAMILY.find((jar) => jar.id === params.id));
    }),
  );
  return sent;
}

describe('the family’s jars on the Jars page (F-037)', () => {
  it('shows the family’s jars first, with who else saves in them', async () => {
    familyJarsServer();
    renderApp('/jars');

    const tiles = await screen.findAllByTestId('jar-tile', {}, LOADED);
    expect(tiles.map((tile) => tile.textContent.split('₴')[0])).toEqual([
      expect.stringMatching(/^Apartment, the family’s jar/),
      expect.stringMatching(/^Italy in September, the family’s jar/),
      expect.stringMatching(/^Car/),
      expect.stringMatching(/^Summer in the Carpathians/),
      expect.stringMatching(/^Dollar cushion/),
      expect.stringMatching(/^New laptop/),
    ]);
    expect(tiles[0]).toHaveTextContent('With Andriy');
    expect(tiles[2]).not.toHaveTextContent('With');
  });

  it('takes money out to spend into both budgets, the person’s own and the family’s, when both are planned (I-053)', async () => {
    const sent = familyJarsServer();
    const month = (request: Request) => new URL(request.url).searchParams.get('month') ?? '';
    server.use(
      http.get('/api/budget', ({ request }) => HttpResponse.json(plannedMonth(month(request)))),
      http.get('/api/budget/family', ({ request }) =>
        HttpResponse.json(familyMonth(month(request))),
      ),
    );
    renderApp('/jars');

    // Car is Olena's own jar: it raises the family's month too (the owner's review, 2026-12-14)
    await userEvent.click(await tileOf('Car'));
    const jar = await screen.findByRole('dialog', { name: 'Car' });
    await userEvent.click(within(jar).getByRole('button', { name: 'Take out' }));
    const dialog = await screen.findByRole('dialog', { name: 'Take out of Car' });
    await userEvent.type(within(dialog).getByLabelText('Amount'), '5000');
    const box = await within(dialog).findByRole('checkbox', { name: /^Add to \w+’s budgets/ });
    expect(within(dialog).getByTestId('raise-mine')).toHaveTextContent(
      'Yours (50 000 ₴ → 55 000 ₴)',
    );
    expect(within(dialog).getByTestId('raise-family')).toHaveTextContent(
      'The family’s (60 000 ₴ → 65 000 ₴)',
    );
    await userEvent.click(box);
    await userEvent.click(within(dialog).getByRole('button', { name: /^Take out 5.000/ }));

    await waitFor(() => {
      expect(sent).toMatchObject([
        { url: '/api/jars/car/moves', body: { action: 'Out', amount: 5_000, toBudget: true } },
      ]);
    });
  });

  it('opens a family jar: saved together, each one’s part, where it lies and who did what', async () => {
    familyJarsServer();
    const user = userEvent.setup();
    renderApp('/jars');

    await user.click(await tileOf('Apartment'));
    const dialog = await screen.findByRole('dialog', { name: 'Apartment' });
    expect(within(dialog).getByText('Saved together')).toBeVisible();
    expect(within(dialog).getByText('Who put in what').closest('section')).toHaveTextContent(
      /You54%100 000 ₴Andriy46%85 000 ₴/,
    );
    const where = within(dialog).getByText('Where it is').closest('section');
    expect(where).toHaveTextContent('Deposit for the new apartment');
    expect(where).toHaveTextContent('Salary card, Andriy’s');
    expect(where).toHaveTextContent('A hidden account of Andriy’s');
    expect(dialog).toHaveTextContent(
      'You can take out only your 100 000 ₴. Andriy’s money stays on their own accounts',
    );

    await user.click(within(dialog).getByRole('button', { name: /History/ }));
    const lines = within(dialog)
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(lines).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^AAndriy put in from Salary card/),
        expect.stringMatching(/^AAndriy put in20 Nov/),
        expect.stringMatching(/^OYou put in from Deposit for the new apartment/),
        expect.stringMatching(/^OYou shared Apartment with the family/),
      ]),
    );
  });

  it('draws a family jar’s icon a second time, light where your part covers it (B-055)', async () => {
    familyJarsServer();
    renderApp('/jars');

    // The glass's icon and its light copy; a jar of your own has the one
    expect(
      (await tileOf('Apartment')).querySelectorAll('[aria-hidden] svg.tabler-icon'),
    ).toHaveLength(2);
    expect((await tileOf('Car')).querySelectorAll('[aria-hidden] svg.tabler-icon')).toHaveLength(1);
  });

  it('opens only your own lines of a family jar’s history (B-045)', async () => {
    familyJarsServer();
    server.use(
      http.get('/api/jars', () =>
        HttpResponse.json(
          JARS_IN_FAMILY.map((jar) => ({
            ...jar,
            history: jar.history.map((line) => ({ ...line, notCounted: line.id === 'a5' })),
          })),
        ),
      ),
    );
    const user = userEvent.setup();
    renderApp('/jars');

    await user.click(await tileOf('Apartment'));
    const dialog = await screen.findByRole('dialog', { name: 'Apartment' });
    await user.click(within(dialog).getByRole('button', { name: /History/ }));
    // The newest is left out of its month's budget, and reads the same as the one that isn't (I-063)
    const andriys = within(dialog).getAllByText('Andriy put in from Salary card');
    expect(andriys).toHaveLength(2);
    for (const line of andriys) expect(line.closest('button')).toBeNull();
    await user.click(
      within(dialog).getByRole('button', { name: /You put in from Deposit for the new apartment/ }),
    );
    expect(
      within(dialog).getByRole('checkbox', { name: 'Don’t count in January’s budget' }),
    ).toBeVisible();
  });

  it('adds a jar for the family', async () => {
    const sent = familyJarsServer();
    const user = userEvent.setup();
    renderApp('/jars');

    await tileOf('Apartment');
    const [newJar] = screen.getAllByRole('button', { name: 'New jar' });
    if (newJar) await user.click(newJar);
    const dialog = await screen.findByRole('dialog', { name: 'New jar' });
    expect(within(dialog).getByText('Only you see it and put money in.')).toBeVisible();
    await user.click(within(dialog).getByText('The family’s'));
    expect(
      within(dialog).getByText('Andriy sees it too and puts money in from their own accounts.'),
    ).toBeVisible();
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Sofa');
    await user.click(within(dialog).getByRole('button', { name: 'Add jar' }));

    expect(await screen.findByText('Sofa added for the family')).toBeInTheDocument();
    expect(sent.map((item) => item.url)).toEqual(['/api/jars']);
    expect(sent[0]?.body).toMatchObject({ name: 'Sofa', forFamily: true });
  });

  it('shares a jar of yours with the family, and keeps a family jar the family’s while others have money in it', async () => {
    const sent = familyJarsServer();
    const user = userEvent.setup();
    renderApp('/jars');

    await user.click(await tileOf('Car'));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Car' })).getByRole('button', {
        name: 'Edit Car',
      }),
    );
    const form = await screen.findByRole('dialog', { name: 'Edit Car' });
    expect(within(form).getByText('Only you save in it')).toBeVisible();
    await user.click(within(form).getByRole('button', { name: 'Share with family' }));
    expect(within(form).getByText('Andriy will save in it too')).toBeVisible();
    await user.click(within(form).getByRole('button', { name: 'Save and share' }));

    expect(await screen.findByText('Car is the family’s now. Andriy sees it')).toBeInTheDocument();
    expect(sent.map((item) => item.url)).toEqual(['/api/jars/car', '/api/jars/car/share']);
    expect(sent[0]?.body).toMatchObject({ forFamily: false });

    await user.keyboard('{Escape}');
    await user.click(await tileOf('Apartment'));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Apartment' })).getByRole('button', {
        name: 'Edit Apartment',
      }),
    );
    const family = await screen.findByRole('dialog', { name: 'Edit Apartment' });
    expect(within(family).getByText('You and Andriy save in it')).toBeVisible();
    expect(within(family).getByText(/Andriy has 85 000 ₴ in it/)).toBeVisible();
    expect(within(family).getByRole('button', { name: 'Make it mine' })).toBeDisabled();
  });
});
