import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { onPopupStep, POPUPS_KEY, usePopupHistory } from './popupHistory';

// In a file of its own: only the first pop-up after the page loads meets the step a reload left (F-041)
it('counts a step left by a reload with a pop-up open as the page', async () => {
  window.history.pushState({ page: 1, [POPUPS_KEY]: 1 }, '');
  const { unmount } = renderHook(() => {
    usePopupHistory(true, vi.fn());
  });
  expect(onPopupStep()).toBe(true);

  unmount();
  // history.back() answers with a popstate a moment later
  await act(() => new Promise((resolve) => setTimeout(resolve, 30)));

  expect((window.history.state as { page?: number }).page).toBe(1);
  expect(onPopupStep()).toBe(false);
});
