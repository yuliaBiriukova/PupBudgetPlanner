import { useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import classes from './GrabBar.module.css';
import { LEAST_ROW_PX, listRoomOf } from './listRoom';

/** A pointer that moves less than this between down and up clicked the bar, not dragged it. */
const CLICK_SLOP_PX = 3;

/**
 * The grab bar under a scrolling list in the desktop column (I-052, owner 2026-12-13), as at the top of the sheets but
 * smaller, in the gap under the list (its block has `GrabBar.module.css`'s `host`). Dragged down it makes the list
 * taller, up shorter, from its title and a row to all its rows; what's under the list moves with it. A click shows all
 * its rows, or puts the list back when they all show; Enter and Space click it, ↑ ↓ move it a row, Home puts it back.
 * `height` is the block's height in pixels, `null` as it was; `block` is the list's block, measured with `listRoomOf`.
 */
export function GrabBar({
  name,
  block,
  height,
  onResize,
}: {
  /** The list's title, for screen readers. */
  name: string;
  block: RefObject<HTMLElement | null>;
  height: number | null;
  onResize: (height: number | null) => void;
}) {
  const { t } = useTranslation();
  const drag = useRef<{ y: number; height: number; least: number; most: number; moved: boolean }>(
    null,
  );
  const [dragging, setDragging] = useState(false);
  /** How much of the list shows, for screen readers. */
  const [shown, setShown] = useState(0);
  const resize = (value: number | null, most = 0) => {
    setShown(value == null || most <= 0 ? 0 : Math.round((value / most) * 100));
    onResize(value);
  };
  const clamp = (value: number, least: number, most: number) =>
    Math.round(Math.min(Math.max(value, least), Math.max(least, most)));
  /** The click: all its rows, or back as it was when they all show already. */
  const toggle = () => {
    const room = listRoomOf(block.current);
    if (!room) return;
    if (room.height < room.most - 1) resize(Math.round(room.most), room.most);
    else resize(null);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const room = listRoomOf(block.current);
    if (!room) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { y: event.clientY, ...room, moved: false };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    if (!start.moved && Math.abs(event.clientY - start.y) < CLICK_SLOP_PX) return;
    if (!start.moved) {
      start.moved = true;
      setDragging(true);
    }
    resize(clamp(start.height + event.clientY - start.y, start.least, start.most), start.most);
  };
  const onPointerUp = () => {
    const start = drag.current;
    drag.current = null;
    setDragging(false);
    if (start && !start.moved) toggle();
  };
  const onPointerCancel = () => {
    drag.current = null;
    setDragging(false);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggle();
      return;
    }
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown' && event.key !== 'Home') return;
    event.preventDefault();
    if (event.key === 'Home') {
      resize(null);
      return;
    }
    const room = listRoomOf(block.current);
    if (!room) return;
    const step = event.key === 'ArrowUp' ? -LEAST_ROW_PX : LEAST_ROW_PX;
    resize(clamp(room.height + step, room.least, room.most), room.most);
  };

  return (
    <div
      className={classes.grab}
      data-dragging={dragging || undefined}
      role="separator"
      aria-orientation="horizontal"
      aria-label={t('common.grabBar.label', { name })}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={shown}
      aria-valuetext={
        height == null ? t('common.grabBar.asItWas') : t('common.grabBar.shown', { share: shown })
      }
      tabIndex={0}
      title={t(height == null ? 'common.grabBar.hint' : 'common.grabBar.hintBack')}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onKeyDown={onKeyDown}
    >
      <span className={classes.bar} aria-hidden />
    </div>
  );
}
