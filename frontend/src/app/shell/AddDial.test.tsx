import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../AppProviders';
import { AddDial } from './AddDial';

/** The + at an address, with its three opened by a tap. */
async function openedAt(url: string) {
  const router = createMemoryRouter([{ path: '*', element: <AddDial onAdd={vi.fn()} /> }], {
    initialEntries: [url],
  });
  render(
    <AppProviders env="test">
      <RouterProvider router={router} />
    </AppProviders>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Add a transaction' }));
  expect(screen.getByRole('button', { name: 'Close' })).toHaveAttribute('aria-expanded', 'true');
  return router;
}

describe('the phone’s +', () => {
  it('stays open when the start address moves on to Transactions, and folds on another page (B-040)', async () => {
    const router = await openedAt('/');

    await act(() => router.navigate('/transactions', { replace: true }));
    expect(screen.getByRole('button', { name: 'Close' })).toHaveAttribute('aria-expanded', 'true');

    await act(() => router.navigate('/accounts'));
    expect(screen.getByRole('button', { name: 'Add a transaction' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });
});
