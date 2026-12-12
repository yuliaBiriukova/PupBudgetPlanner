import { useLayoutEffect, type RefObject } from 'react';
import { scrollParentOf } from '../../shared/ui/scrollParent';

/** The room the column keeps under it, as FitColumn's. */
const COLUMN_GAP_PX = 16;

/**
 * Final prototype: a list made taller can make the desktop column longer than the window. It then has no scroll of its
 * own: it moves with the page until its end shows, 16 px above the window's bottom, and sticks there; shorter than the
 * window it sticks under the slim bar as it did. `columns` is the page's two columns; the column is its first child.
 */
export function useLongColumn(columns: RefObject<HTMLElement | null>, on: boolean) {
  useLayoutEffect(() => {
    const column = columns.current?.firstElementChild;
    if (!(column instanceof HTMLElement) || !on) return;
    const main = scrollParentOf(column);
    if (!main) return;
    const stuck = parseFloat(getComputedStyle(column).top) || COLUMN_GAP_PX;
    const place = () => {
      const room = main.clientHeight - column.offsetHeight - COLUMN_GAP_PX;
      column.style.setProperty('top', `${String(Math.min(stuck, room))}px`);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(column);
    observer.observe(main);
    return () => {
      observer.disconnect();
      column.style.removeProperty('top');
    };
  }, [columns, on]);
}
