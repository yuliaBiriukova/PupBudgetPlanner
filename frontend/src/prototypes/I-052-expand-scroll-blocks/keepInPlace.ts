import { useLayoutEffect, useRef } from 'react';
import { scrollParentOf } from '../../shared/ui/scrollParent';

/**
 * Final prototype: a list opened or put back stays where it was under the pointer. The column stops sticking while a list
 * is open (it's then longer than the window and scrolls with the page), so the page scrolls by as much as the list's
 * title moved. Called with what changes; returns what to call with the list's element just before it does.
 */
export function useKeepInPlace(changes: unknown): (element: Element | null) => void {
  const held = useRef<{ element: Element; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!held.current) return;
    // After the column has fitted the window again (its own frame, asked for before this one)
    const frame = requestAnimationFrame(() => {
      const hold = held.current;
      held.current = null;
      if (!hold) return;
      const main = scrollParentOf(hold.element);
      if (main) main.scrollTop += hold.element.getBoundingClientRect().top - hold.top;
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [changes]);
  return (element) => {
    if (element) held.current = { element, top: element.getBoundingClientRect().top };
  };
}
