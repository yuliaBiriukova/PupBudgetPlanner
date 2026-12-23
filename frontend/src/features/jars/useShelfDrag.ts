import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { flushSync } from 'react-dom';
import { scrollParentOf } from '../../shared/ui/scrollParent';

/** How long a finger holds a jar before it lifts; until then a swipe scrolls the page. */
const HOLD_MS = 350;
/** How far the pointer goes, in px, before a press is a drag (the mouse) or a swipe (a finger). */
const SLIP = 6;
/** How near the page's top or bottom edge a held jar scrolls it, in px. */
const EDGE = 56;
const SLIDE: KeyframeAnimationOptions = { duration: 200, easing: 'ease-out' };

interface Session {
  id: string;
  el: HTMLElement;
  /** Where in the jar it was taken. */
  grabX: number;
  grabY: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  /** Lifted off the shelf: it follows the pointer. */
  live: boolean;
  /** Moved since it was pressed: letting go is not a click. */
  moved: boolean;
  /** Takes the window's listeners, the hold and the scrolling away. */
  stop: () => void;
}

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const STEPS: Partial<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowUp: -1,
  ArrowRight: 1,
  ArrowDown: 1,
};

const sameOrder = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, index) => id === b[index]);

/** `ids` with `id` at the place `to`. */
function movedTo(ids: readonly string[], id: string, to: number): string[] {
  const next = ids.filter((other) => other !== id);
  next.splice(to, 0, id);
  return next;
}

/**
 * Jars dragged on the shelf's grid (I-056): the jar itself, at once with the mouse, held for a moment with a finger; it
 * follows the pointer, the others move over to make its place, and the page scrolls when the pointer nears its edge.
 * Shift and an arrow key move the focused jar one place. While a jar is dragged only the CSS order changes, so a finger
 * never loses the element it holds; `onMove` gets the new order when it is let go.
 *
 * Spread `itemProps` on each jar's list item and `handleProps` on the button inside it that is dragged.
 */
export function useShelfDrag(ids: string[], onMove: (ids: string[], id: string) => void) {
  const shelf = useRef<HTMLUListElement>(null);
  const session = useRef<Session>(undefined);
  const spots = useRef(new Map<string, { x: number; y: number }>());
  const [held, setHeld] = useState<string>();
  /** The order as the person has it: while a jar is dragged, and after a move until `ids` are in it too. */
  const [draft, setDraft] = useState<string[]>();
  // A jar added or closed meanwhile: the list as it is now wins
  const known = draft?.length === ids.length && ids.every((id) => draft.includes(id));
  if (draft && (!known || (!held && sameOrder(draft, ids)))) setDraft(undefined);
  const order = draft && known ? draft : ids;
  const latest = useRef({ order, onMove });
  const justDragged = useRef(false);
  /** The jar moved with the keyboard: the browser drops its focus when its element moves in the list. */
  const refocus = useRef<{ id: string; to: number }>(undefined);

  const items = () =>
    Array.from(shelf.current?.querySelectorAll<HTMLElement>('[data-shelf-id]') ?? []);

  const follow = () => {
    const s = session.current;
    const list = shelf.current;
    if (!s?.live || !list) return;
    const box = list.getBoundingClientRect();
    const dx = s.x - box.left - s.grabX - s.el.offsetLeft;
    const dy = s.y - box.top - s.grabY - s.el.offsetTop;
    s.el.style.transform = `translate(${String(dx)}px, ${String(dy)}px) scale(1.03)`;
  };

  // After every render: the jars whose place changed slide to it from where they were
  useLayoutEffect(() => {
    latest.current = { order, onMove };
    for (const el of items()) {
      const id = el.dataset.shelfId ?? '';
      const now = { x: el.offsetLeft, y: el.offsetTop };
      const was = spots.current.get(id);
      spots.current.set(id, now);
      if (!was || (was.x === now.x && was.y === now.y)) continue;
      if (id === session.current?.id || calm()) continue;
      const from = `translate(${String(was.x - now.x)}px, ${String(was.y - now.y)}px)`;
      el.animate([{ transform: from }, { transform: 'none' }], SLIDE);
    }
    follow();
    const focus = refocus.current;
    if (focus && order[focus.to] === focus.id) {
      refocus.current = undefined;
      const moved = items().find((el) => el.dataset.shelfId === focus.id);
      moved?.querySelector<HTMLElement>('[data-shelf-handle]')?.focus();
    }
  });

  /** Gives the held jar the place it is nearest to. */
  const place = () => {
    const s = session.current;
    const list = shelf.current;
    if (!s?.live || !list) return;
    const box = list.getBoundingClientRect();
    const x = s.x - box.left - s.grabX;
    const y = s.y - box.top - s.grabY;
    let nearest = s.id;
    let shortest = Infinity;
    for (const el of items()) {
      const distance = Math.hypot(el.offsetLeft - x, el.offsetTop - y);
      if (distance < shortest) {
        shortest = distance;
        nearest = el.dataset.shelfId ?? s.id;
      }
    }
    if (nearest !== s.id) {
      const { order: current } = latest.current;
      const next = movedTo(current, s.id, current.indexOf(nearest));
      latest.current.order = next;
      // Drawn at once: the next place is worked out from where the jars stand
      flushSync(() => {
        setDraft(next);
      });
    }
    follow();
  };

  /** The shelf's list: it appears once the jars have loaded. */
  const listRef = useCallback((list: HTMLUListElement) => {
    shelf.current = list;
    // Once a finger holds a jar it drags it, and the page stays
    const keepPage = (event: TouchEvent) => {
      if (session.current?.live) event.preventDefault();
    };
    list.addEventListener('touchmove', keepPage, { passive: false });
    return () => {
      list.removeEventListener('touchmove', keepPage);
      session.current?.stop();
      shelf.current = null;
      setHeld(undefined);
      setDraft(undefined);
    };
  }, []);

  const press = (event: ReactPointerEvent<HTMLElement>, id: string) => {
    if (event.button !== 0 || session.current) return;
    const el = event.currentTarget.closest<HTMLElement>('[data-shelf-id]');
    if (!el) return;
    justDragged.current = false;
    const finger = event.pointerType !== 'mouse';
    const { pointerId } = event;
    const box = el.getBoundingClientRect();
    const scroller = scrollParentOf(el) ?? document.documentElement;
    let frame = 0;
    let before: string[] = [];

    const scroll = () => {
      const view = scroller.getBoundingClientRect();
      const top = Math.max(view.top, 0);
      const bottom = Math.min(view.bottom, window.innerHeight);
      const by =
        s.y < top + EDGE
          ? -Math.ceil((top + EDGE - s.y) / 6)
          : s.y > bottom - EDGE
            ? Math.ceil((s.y - bottom + EDGE) / 6)
            : 0;
      // A jar lifted near the edge doesn't scroll the page until it is moved
      if (by && s.moved) {
        const was = scroller.scrollTop;
        scroller.scrollTop += by;
        if (scroller.scrollTop !== was) place();
      }
      frame = requestAnimationFrame(scroll);
    };
    const lift = () => {
      s.live = true;
      setHeld(id);
      before = latest.current.order;
      setDraft(before);
      frame = requestAnimationFrame(scroll);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      s.x = e.clientX;
      s.y = e.clientY;
      s.moved ||= Math.hypot(s.x - s.startX, s.y - s.startY) > SLIP;
      if (!s.live && s.moved) {
        if (finger) {
          s.stop();
          return;
        }
        lift();
      }
      place();
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      const { live, moved } = s;
      s.stop();
      if (!live) return;
      const from = el.style.transform;
      el.style.transform = '';
      if (from && !calm()) el.animate([{ transform: from }, { transform: 'none' }], SLIDE);
      const { order: after } = latest.current;
      const changed = e.type === 'pointerup' && !sameOrder(after, before);
      setHeld(undefined);
      // Put back where it was: the list may have changed meanwhile, so it shows as it is now
      if (!changed) setDraft(undefined);
      if (moved) {
        // The click that follows letting go isn't one
        justDragged.current = true;
        window.setTimeout(() => {
          justDragged.current = false;
        }, 0);
      }
      if (changed) latest.current.onMove(after, id);
    };
    const hold = finger ? window.setTimeout(lift, HOLD_MS) : undefined;
    const s: Session = {
      id,
      el,
      grabX: event.clientX - box.left,
      grabY: event.clientY - box.top,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      live: false,
      moved: false,
      stop: () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', end);
        window.removeEventListener('pointercancel', end);
        window.clearTimeout(hold);
        cancelAnimationFrame(frame);
        session.current = undefined;
      },
    };
    session.current = s;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  const itemProps = (id: string) => ({
    'data-shelf-id': id,
    'data-held': held === id ? true : undefined,
    style: { order: order.indexOf(id) },
  });

  const handleProps = (id: string) => ({
    'data-shelf-handle': true,
    'aria-keyshortcuts': 'Shift+ArrowLeft Shift+ArrowRight',
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      press(event, id);
    },
    // A held finger opens the browser's menu otherwise; the mouse's right button still does
    onContextMenu: (event: ReactMouseEvent<HTMLElement>) => {
      if (session.current) event.preventDefault();
    },
    onClickCapture: (event: ReactMouseEvent<HTMLElement>) => {
      if (!justDragged.current) return;
      event.preventDefault();
      event.stopPropagation();
    },
    onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => {
      const step = event.shiftKey ? STEPS[event.key] : undefined;
      if (!step || session.current) return;
      event.preventDefault();
      const { order: current } = latest.current;
      const to = current.indexOf(id) + step;
      if (to < 0 || to >= current.length) return;
      const next = movedTo(current, id, to);
      refocus.current = { id, to };
      latest.current.order = next;
      setDraft(next);
      onMove(next, id);
    },
  });

  return { listRef, itemProps, handleProps };
}
