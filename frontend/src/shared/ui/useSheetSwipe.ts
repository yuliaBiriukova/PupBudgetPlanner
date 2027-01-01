import { useEffect, useRef, useState } from 'react';

// Vaul's numbers (I-015 references), approved with the demo on 2026-11-01
/** Let go past this share of the sheet's height and it closes. */
export const CLOSE_SHARE = 0.25;
/** A flick down faster than this (px per ms) closes it however short. */
export const FLICK_SPEED = 0.4;
/** A flick shorter than this is a tap that wobbled, not a flick. */
const MIN_FLICK = 8;

/** Whether a sheet let go `dy` px down (of its `height`), moving at `speed` px per ms, closes or slides back. */
export function shouldClose(dy: number, height: number, speed: number): boolean {
  return dy > height * CLOSE_SHARE || (speed > FLICK_SPEED && dy > MIN_FLICK);
}

/** Up past where it started the sheet barely gives: it's already as tall as it gets. */
function resist(dy: number): number {
  return dy >= 0 ? dy : -8 * Math.log1p(-dy / 8);
}

interface Drag {
  y0: number;
  height: number;
  dy: number;
  samples: { y: number; t: number }[];
  saved: { transform: string; duration: string; overlayOpacity: string; overlayDuration: string };
}

/**
 * Swipe down to close a phone sheet (I-015), only from its handle or title (`data-sheet-drag`): a swipe that starts on
 * the content scrolls it and never closes the sheet, which would lose what was typed (B-041).
 * The sheet and the dimmed page follow the finger; let go, and the sheet closes (Mantine's own exit carries on from
 * where it was) or slides back with Mantine's transition, which is off with reduced motion.
 */
export function useSheetSwipe(onClose: () => void) {
  const [content, setContent] = useState<HTMLElement | null>(null);
  const [overlay, setOverlay] = useState<HTMLElement | null>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (!content) return;
    let drag: Drag | null = null;

    const begin = (y: number) => {
      drag = {
        y0: y,
        height: content.offsetHeight,
        dy: 0,
        samples: [{ y, t: performance.now() }],
        saved: {
          transform: content.style.transform,
          duration: content.style.transitionDuration,
          overlayOpacity: overlay?.style.opacity ?? '',
          overlayDuration: overlay?.style.transitionDuration ?? '',
        },
      };
      content.dataset.dragging = '';
      content.style.transitionDuration = '0ms';
      if (overlay) overlay.style.transitionDuration = '0ms';
    };
    const move = (y: number) => {
      if (!drag) return;
      const t = performance.now();
      drag.samples.push({ y, t });
      while (drag.samples.length > 2 && t - (drag.samples[0]?.t ?? t) > 100) drag.samples.shift();
      drag.dy = resist(y - drag.y0);
      content.style.transform = `translateY(${String(drag.dy)}px)`;
      if (overlay && drag.height > 0) {
        overlay.style.opacity = String(Math.max(0, 1 - Math.max(drag.dy, 0) / drag.height));
      }
    };
    const end = () => {
      if (!drag) return;
      const { samples, dy, height, saved } = drag;
      const first = samples[0];
      const last = samples.at(-1);
      const speed = first && last && last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0;
      drag = null;
      delete content.dataset.dragging;
      // Mantine's transition is back on: its exit, or the slide back into place
      content.style.transitionDuration = saved.duration;
      if (overlay) overlay.style.transitionDuration = saved.overlayDuration;
      if (shouldClose(dy, height, speed)) {
        close.current();
        return;
      }
      content.style.transform = saved.transform;
      if (overlay) overlay.style.opacity = saved.overlayOpacity;
    };

    // The handle and the title: pointer events (a finger, a mouse or a pen); the CSS turns the browser's panning off.
    // A control in the title row (the close button, the transaction form's Expense / Income switch, F-018) is tapped,
    // not dragged
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Element;
      if (
        e.button !== 0 ||
        drag ||
        !target.closest('[data-sheet-drag]') ||
        target.closest('button, label, input, a')
      ) {
        return;
      }
      try {
        content.setPointerCapture(e.pointerId);
      } catch {
        // A pointer the browser doesn't know (a synthetic one in a test): no capture, the drag still works
      }
      begin(e.clientY);
    };
    const onPointerMove = (e: PointerEvent) => {
      move(e.clientY);
    };

    content.addEventListener('pointerdown', onPointerDown);
    content.addEventListener('pointermove', onPointerMove);
    content.addEventListener('pointerup', end);
    content.addEventListener('pointercancel', end);
    return () => {
      content.removeEventListener('pointerdown', onPointerDown);
      content.removeEventListener('pointermove', onPointerMove);
      content.removeEventListener('pointerup', end);
      content.removeEventListener('pointercancel', end);
    };
  }, [content, overlay]);

  return { setContent, setOverlay };
}
