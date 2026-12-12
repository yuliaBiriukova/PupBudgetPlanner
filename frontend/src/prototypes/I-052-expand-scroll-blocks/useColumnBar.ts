import { useLayoutEffect, type RefObject } from 'react';

/**
 * Final prototype: while the desktop column scrolls in itself, its scroll bar sits in the gap beside it, not in its
 * width (the calendar's amounts would be cut). Its width (none for overlay bars) comes off the column's right padding.
 * `columns` is the page's two columns; the column is its first child.
 */
export function useColumnBar(columns: RefObject<HTMLElement | null>, on: boolean) {
  useLayoutEffect(() => {
    const column = columns.current?.firstElementChild;
    if (!(column instanceof HTMLElement)) return;
    if (!on) {
      column.style.removeProperty('--bar');
      return;
    }
    column.style.setProperty('--bar', `${String(column.offsetWidth - column.clientWidth)}px`);
  }, [columns, on]);
}
