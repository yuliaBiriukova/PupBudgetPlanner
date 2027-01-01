import { QueryClient } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AppProviders } from '../app/AppProviders';
import { routes } from '../app/routes';

/**
 * How long a wait for the app's first load may take: over a second on a busy machine (CI's runner with its
 * four test workers, B-017), more than Testing Library's default 1 s.
 */
export const LOADED = { timeout: 4000 };

function createTestQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

/** Renders the whole app at the given URL with all providers, as in the browser. */
export function renderApp(url = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [url] });
  const queryClient = createTestQueryClient();

  const result = render(
    <AppProviders queryClient={queryClient} env="test">
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return { ...result, queryClient, router };
}

/** An answer of the fake API held back: it waits for `opened` until the test calls `open`. */
export function gate() {
  let pass: (() => void) | undefined;
  const opened = new Promise<void>((resolve) => {
    pass = resolve;
  });
  return { opened, open: () => pass?.() };
}

/** Waits until `loaded` (the new data is in the query cache) and the page has drawn it. */
export async function drawnAfter(loaded: () => boolean) {
  await waitFor(() => {
    if (!loaded()) throw new Error('Not loaded yet');
  });
  // TanStack Query tells the page in a task of its own
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
}
