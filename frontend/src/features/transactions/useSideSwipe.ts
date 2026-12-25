import { useRef, type MouseEvent, type PointerEvent } from 'react';

/** How far a swipe goes before it moves a step, and how far the content follows the finger. */
const SWIPE_PX = 56;
const FOLLOW = 0.5;
/** With nothing on that side the content only gives a little. */
const FOLLOW_AT_END = 0.15;
/** The finger moves this far before the swipe is sideways or not: the sheet's own (useSheetSwipe). */
const SLOP = 8;

/** Back in time (a swipe right) or forward (a swipe left). */
export type SwipeStep = -1 | 1;

interface SideSwipe {
  /** Whether there is anything on that side to go to. */
  canStep: (step: SwipeStep) => boolean;
  onStep: (step: SwipeStep) => void;
}

/**
 * A finger's swipe left or right that moves a step in time: the month of the totals (F-020), the week of the form's days
 * (I-062). What `content` holds follows the finger a little; a mouse doesn't swipe, and a swipe never presses what's
 * under it. The element with the handlers needs `touch-action: pan-y`, so the page still scrolls up and down.
 */
export function useSideSwipe<T extends HTMLElement>({ canStep, onStep }: SideSwipe) {
  const content = useRef<T>(null);
  const drag = useRef<{ x: number; y: number; sideways: boolean | null } | null>(null);
  const swallowClick = useRef(false);

  const follow = (dx: number | null) => {
    const el = content.current;
    if (!el) return;
    el.toggleAttribute('data-dragging', dx !== null);
    el.style.transform = dx === null ? '' : `translateX(${String(dx)}px)`;
    el.style.opacity = dx === null ? '' : String(1 - Math.min(0.6, Math.abs(dx) / 300));
  };
  const stepOf = (dx: number): SwipeStep => (dx < 0 ? 1 : -1);

  const handlers = {
    onPointerDown: (event: PointerEvent) => {
      // The last swipe may have ended without a click to swallow: this press is a new one
      swallowClick.current = false;
      if (event.pointerType === 'mouse' || !(canStep(-1) || canStep(1))) return;
      drag.current = { x: event.clientX, y: event.clientY, sideways: null };
    },
    onPointerMove: (event: PointerEvent) => {
      const start = drag.current;
      if (!start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (start.sideways === null && Math.max(Math.abs(dx), Math.abs(dy)) >= SLOP)
        start.sideways = Math.abs(dx) > Math.abs(dy);
      if (!start.sideways) return;
      follow(dx * (canStep(stepOf(dx)) ? FOLLOW : FOLLOW_AT_END));
    },
    onPointerUp: (event: PointerEvent) => {
      const start = drag.current;
      drag.current = null;
      follow(null);
      if (!start?.sideways) return;
      swallowClick.current = true;
      const dx = event.clientX - start.x;
      const step = stepOf(dx);
      if (Math.abs(dx) >= SWIPE_PX && canStep(step)) onStep(step);
    },
    onPointerCancel: () => {
      drag.current = null;
      follow(null);
    },
    onClickCapture: (event: MouseEvent) => {
      if (!swallowClick.current) return;
      swallowClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };

  return { content, handlers };
}
