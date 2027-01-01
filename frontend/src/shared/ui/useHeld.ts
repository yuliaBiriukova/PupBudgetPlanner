import { useState } from 'react';

/**
 * `value`, or what it was when `hold` began (B-047). A form stays open after its change is saved, until the page's data is
 * loaded again; held while it saves, its figures don't change under what was typed, which would count the change twice.
 * `value` must stay the same object between renders, as a query's data does.
 */
export function useHeld<T>(value: T, hold: boolean): T {
  const [held, setHeld] = useState(value);
  if (!hold && held !== value) setHeld(value);
  return hold ? held : value;
}
