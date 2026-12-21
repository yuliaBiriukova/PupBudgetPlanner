import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { LOADED, renderApp } from '../../test/render';
import { server } from '../../test/server';
import { account, OVERVIEW } from '../accounts/accountsTestData';
import { DEFAULT_CATEGORIES } from '../categories/categoriesTestData';
import { TAX_SETTINGS } from './taxesTestData';

describe('what is taxed on the Taxes page', () => {
  it('names each account with its currency, so two of one name are told apart (B-036)', async () => {
    const sent: unknown[] = [];
    server.use(
      http.get('/api/taxes', () => HttpResponse.json(TAX_SETTINGS)),
      http.get('/api/categories', () => HttpResponse.json(DEFAULT_CATEGORIES)),
      http.get('/api/accounts', () =>
        HttpResponse.json({
          ...OVERVIEW,
          accounts: [account('mono', 'Mono'), account('mono-usd', 'Mono', { currency: 'USD' })],
        }),
      ),
      http.put('/api/taxes/taxed', async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json({ ...TAX_SETTINGS, taxedAccounts: ['mono', 'mono-usd'] });
      }),
    );
    renderApp('/taxes');

    const dollars = await screen.findByRole('button', { name: 'Mono USD' }, LOADED);
    expect(screen.getByRole('button', { name: 'Mono UAH' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(dollars).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(dollars);
    expect(await screen.findByRole('button', { name: 'Mono USD', pressed: true })).toBeVisible();
    expect(sent).toEqual([{ accounts: ['mono', 'mono-usd'], categories: [] }]);
  });
});
