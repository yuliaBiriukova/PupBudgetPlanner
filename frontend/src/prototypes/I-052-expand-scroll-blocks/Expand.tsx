import { ActionIcon, Tooltip, UnstyledButton } from '@mantine/core';
import { IconArrowsMaximize, IconArrowsMinimize } from '@tabler/icons-react';
import {
  useCallback,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { cx } from '../../shared/ui/cx';
import { ResponsiveDialog } from '../../shared/ui/ResponsiveDialog';
import classes from './Expand.module.css';
import { LEAST_ROW_PX } from './roomOf';

/** A block's title with its control at the end of the line. */
export function BlockHead({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className={classes.head}>
      {title}
      {children}
    </div>
  );
}

/** Variant 1: the corner arrows at the end of the title, to open the block in place or put it back. */
export function ExpandButton({
  open,
  name,
  onClick,
}: {
  open: boolean;
  name: string;
  onClick: () => void;
}) {
  const label = open ? `Show less of ${name}` : `Show more of ${name}`;
  return (
    <Tooltip label={open ? 'Show less' : 'Show more'} openDelay={400}>
      <ActionIcon
        variant="subtle"
        color="gray"
        size={32}
        className={classes.expand}
        aria-label={label}
        aria-expanded={open}
        onClick={onClick}
      >
        {open ? (
          <IconArrowsMinimize size={16} stroke={1.7} />
        ) : (
          <IconArrowsMaximize size={16} stroke={1.7} />
        )}
      </ActionIcon>
    </Tooltip>
  );
}

/** Variant 2: a quiet link at the end of the title, "See all 13", opening the whole list in a sheet. */
export function SeeAll({
  count,
  title,
  children,
}: {
  count: number;
  title: string;
  /** The list, given a way to close the sheet (a row that acts closes it first). */
  children: (close: () => void) => ReactNode;
}) {
  const [opened, setOpened] = useState(false);
  const close = () => {
    setOpened(false);
  };
  return (
    <>
      <UnstyledButton
        className={classes.seeAll}
        aria-haspopup="dialog"
        onClick={() => {
          setOpened(true);
        }}
      >
        See all {count}
      </UnstyledButton>
      <ResponsiveDialog opened={opened} onClose={close} title={title}>
        <div className={classes.sheetList}>{children(close)}</div>
      </ResponsiveDialog>
    </>
  );
}

/** The least a block keeps when the line is dragged against it: its title and a row. */
const LEAST_PX = 96;
/** One press of ↑ or ↓ on the line moves it a row. */
const STEP_PX = 44;

/**
 * Variant 3: the line between two blocks, a grip in its middle. Dragging it up or down gives one block more of the
 * column and the other less; ↑ ↓ move it a row; a double click puts it back where it was. `top` is the height above it
 * in pixels, `null` when it hasn't moved.
 */
export function Handle({
  label,
  top,
  measure,
  onMove,
}: {
  label: string;
  top: number | null;
  /**
   * The room above and below the line now; the most the block above can take (all its rows) and the least it must
   * (so the one below isn't left with room it can't fill).
   */
  measure: () => { above: number; below: number; mostAbove: number; leastAbove: number } | null;
  onMove: (top: number | null) => void;
}) {
  const drag = useRef<{
    y: number;
    above: number;
    total: number;
    most: number;
    least: number;
  } | null>(null);
  const [dragging, setDragging] = useState(false);
  /** The share of the room above the line, for screen readers: half until it moves. */
  const [share, setShare] = useState(50);
  const move = (value: number | null, total: number) => {
    setShare(value == null || total <= 0 ? 50 : Math.round((value / total) * 100));
    onMove(value);
  };
  const clamp = useCallback((value: number, total: number, most: number, least: number) => {
    const low = Math.max(LEAST_PX, least);
    const high = Math.max(low, Math.min(most, total - LEAST_PX));
    return Math.round(Math.min(Math.max(value, low), high));
  }, []);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const room = measure();
    if (!room) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      y: event.clientY,
      above: room.above,
      total: room.above + room.below,
      most: room.mostAbove,
      least: room.leastAbove,
    };
    setDragging(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    move(
      clamp(start.above + event.clientY - start.y, start.total, start.most, start.least),
      start.total,
    );
  };
  const onPointerUp = () => {
    drag.current = null;
    setDragging(false);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown' && event.key !== 'Home') return;
    event.preventDefault();
    if (event.key === 'Home') {
      move(null, 0);
      return;
    }
    const room = measure();
    if (!room) return;
    const step = event.key === 'ArrowUp' ? -STEP_PX : STEP_PX;
    const total = room.above + room.below;
    move(clamp(room.above + step, total, room.mostAbove, room.leastAbove), total);
  };

  return (
    <div
      className={cx(classes.handle, dragging && classes.dragging)}
      role="separator"
      aria-orientation="horizontal"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={top == null ? 50 : share}
      aria-valuetext={top == null ? 'Half each' : `${String(share)}% above`}
      tabIndex={0}
      title="Drag to share the room. A double click puts it back."
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={() => {
        move(null, 0);
      }}
      onKeyDown={onKeyDown}
    >
      <span className={classes.grip} aria-hidden />
    </div>
  );
}

/** A pointer that moves less than this between down and up clicked the bar, not dragged it. */
const CLICK_SLOP_PX = 3;

/**
 * Final prototype: the grab bar at a list's bottom, as at the top of the sheets. Dragging it makes the list taller or
 * shorter, from a row to all its rows; what's under the list moves with it. A click shows all its rows, or puts it back
 * when they all show (Enter and Space too); ↑ ↓ move it a row; Home puts it back. `height` is the list's height in
 * pixels, `null` when it's as it was.
 */
export function Resizer({
  name,
  height,
  measure,
  onResize,
}: {
  name: string;
  height: number | null;
  measure: () => { height: number; least: number; most: number } | null;
  onResize: (height: number | null) => void;
}) {
  const drag = useRef<{
    y: number;
    height: number;
    least: number;
    most: number;
    moved: boolean;
  } | null>(null);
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
    const room = measure();
    if (!room) return;
    if (room.height < room.most - 1) resize(Math.round(room.most), room.most);
    else resize(null);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const room = measure();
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
    const room = measure();
    if (!room) return;
    const step = event.key === 'ArrowUp' ? -LEAST_ROW_PX : LEAST_ROW_PX;
    resize(clamp(room.height + step, room.least, room.most), room.most);
  };

  return (
    <div
      className={cx(classes.resizer, dragging && classes.dragging)}
      role="separator"
      aria-orientation="horizontal"
      aria-label={`Height of ${name}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={shown}
      aria-valuetext={height == null ? 'As it was' : `${String(shown)}% of its rows show`}
      tabIndex={0}
      title={
        height == null
          ? 'Drag to make the list taller or shorter, or click to show all of it'
          : 'Drag to make the list taller or shorter, or click to show all of it or put it back'
      }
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
