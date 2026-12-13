import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { scrollParentOf } from './scrollParent';

/** The room the fitted column keeps under it and over it once it sticks. */
const COLUMN_GAP_PX = 16;

/**
 * The least the column's parts take: each as it is, or at its min-height when it has one. A part whose least depends on
 * its content (a CSS `calc-size()`, which reads as no number here) names it in `--fit-least` and takes that or its own
 * height, the smaller (Budget's two lists, I-047).
 */
function leastHeight(column: HTMLElement): number {
  return Array.from(column.children).reduce((sum, part) => {
    const style = getComputedStyle(part);
    const height = part.getBoundingClientRect().height;
    const named = parseFloat(style.getPropertyValue('--fit-least'));
    const min = Number.isNaN(named) ? parseFloat(style.minHeight) : Math.min(named, height);
    return (
      sum +
      (Number.isNaN(min) || min === 0 ? height : min) +
      parseFloat(style.marginTop) +
      parseFloat(style.marginBottom)
    );
  }, 0);
}

/**
 * A desktop page's left column (Transactions, F-020; Budget, F-033): sticky, and ending 16 px above the window's bottom
 * at every scroll position, so all of it is on screen and its stretching part (min-height, `flex: 1`) scrolls inside it.
 * It ends no lower than the column beside it (its next sibling): a sticky column taller than the room left at the
 * page's end is pushed up, its top under the window's (B-008). Its CSS makes it sticky and a flex column.
 *
 * `grown` (I-052): a list in it was made taller with its grab bar, so it isn't fitted: it's as long as its parts. Longer
 * than the window it has no scroll of its own: it moves with the page until its end shows, 16 px above the window's
 * bottom, and sticks there; shorter, it sticks where its CSS says.
 */
export function FitColumn({
  fit,
  grown = false,
  className,
  children,
}: {
  fit: boolean;
  grown?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!fit) {
      el.style.maxHeight = '';
      return;
    }
    const main = scrollParentOf(el);
    if (!main) return;
    if (grown) {
      el.style.maxHeight = '';
      // Where its CSS sticks it, read before it's moved
      const stuck = parseFloat(getComputedStyle(el).top) || COLUMN_GAP_PX;
      const place = () => {
        const room = main.clientHeight - el.offsetHeight - COLUMN_GAP_PX;
        el.style.top = `${String(Math.min(stuck, room))}px`;
      };
      place();
      const observer = new ResizeObserver(place);
      observer.observe(el);
      observer.observe(main);
      return () => {
        observer.disconnect();
        el.style.top = '';
      };
    }
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = main.getBoundingClientRect();
        // Where it sticks: its CSS top (Transactions' 16 px, Budget's under its slim bar)
        const stuck = parseFloat(getComputedStyle(el).top) || COLUMN_GAP_PX;
        const top = Math.max(el.getBoundingClientRect().top, box.top + stuck);
        const receipts = el.nextElementSibling?.getBoundingClientRect().bottom ?? Infinity;
        const bottom = Math.min(box.bottom - COLUMN_GAP_PX, receipts);
        el.style.maxHeight = `${String(Math.round(Math.max(bottom - top, leastHeight(el))))}px`;
      });
    };
    measure();
    main.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    // The totals above it (B-007) or the receipts beside it (B-008) change height without a scroll: it fits again
    const observer = new ResizeObserver(measure);
    if (main.firstElementChild) observer.observe(main.firstElementChild);
    if (el.nextElementSibling) observer.observe(el.nextElementSibling);
    return () => {
      cancelAnimationFrame(frame);
      main.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      observer.disconnect();
    };
  }, [fit, grown]);

  return (
    <div className={className} ref={ref}>
      {children}
    </div>
  );
}
