import { useState } from 'react';

/** A list in a desktop page's left column shows this many rows until *Show all* (I-057). */
export const FIRST_ROWS = 10;

/**
 * A long list cut at its first 10 rows, with `ShowAll` under it (I-057): how many rows to show, and whether the list is
 * long enough for a *Show all*. Not remembered: key the list's component by what it lists, so another month or filter
 * starts at 10 rows again.
 *
 * `cut`: off where the list shows whole (the phone and tablet, a sheet). `picked`: the picked row's place in the list
 * (−1 for none); one past the 10th opens the whole list, so it's on screen.
 */
export function useFirstRows(count: number, { cut = true, picked = -1 } = {}) {
  const [choice, setChoice] = useState<boolean | null>(null);
  const long = cut && count > FIRST_ROWS;
  const all = choice ?? picked >= FIRST_ROWS;
  return { long, all, shown: long && !all ? FIRST_ROWS : count, setAll: setChoice };
}
