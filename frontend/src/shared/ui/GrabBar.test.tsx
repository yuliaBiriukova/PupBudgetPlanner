import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GrabBar } from './GrabBar';
import { listRoomOf } from './listRoom';

/**
 * A list's block as the browser would lay it out (jsdom has no layout): `height` tall, its scroll area `room` tall with
 * `rows` px of rows in it, so the rest (its title) is `height - room`.
 */
function blockOf({ height, room, rows }: { height: number; room: number; rows: number }) {
  const block = document.createElement('section');
  const viewport = document.createElement('div');
  viewport.className = 'mantine-ScrollArea-viewport';
  block.append(viewport);
  block.getBoundingClientRect = () => ({ height }) as DOMRect;
  Object.defineProperty(viewport, 'clientHeight', { value: room });
  Object.defineProperty(viewport, 'scrollHeight', { value: rows });
  return block;
}

/** A list 200 px tall, its title 50: one row (44) makes it 94, all its 600 px of rows 650. */
const LONG = { height: 200, room: 150, rows: 600 };

function renderBar(sizes = LONG, height: number | null = null) {
  const onResize = vi.fn();
  const block = { current: blockOf(sizes) };
  render(
    <GrabBar name="Spent outside the plan" block={block} height={height} onResize={onResize} />,
  );
  return {
    onResize,
    bar: screen.getByRole('separator', { name: 'Height of Spent outside the plan' }),
  };
}

beforeEach(() => {
  // jsdom has no pointer capture
  Element.prototype.setPointerCapture = vi.fn();
});

describe('listRoomOf', () => {
  it('measures a list from a row to all its rows, its title as it is', () => {
    expect(listRoomOf(blockOf(LONG))).toEqual({ height: 200, least: 94, most: 650 });
  });

  it('keeps a list with fewer rows than one as it is', () => {
    expect(listRoomOf(blockOf({ height: 80, room: 30, rows: 30 }))).toEqual({
      height: 80,
      least: 80,
      most: 80,
    });
  });

  it('measures nothing without a scroll area', () => {
    expect(listRoomOf(document.createElement('section'))).toBeNull();
    expect(listRoomOf(null)).toBeNull();
  });
});

describe('GrabBar', () => {
  it('shows all the rows on a click', () => {
    const { onResize, bar } = renderBar();
    expect(bar).toHaveAttribute('aria-valuetext', 'As it was');
    fireEvent.pointerDown(bar, { pointerId: 1, clientY: 100 });
    fireEvent.pointerUp(bar, { pointerId: 1, clientY: 101 });
    expect(onResize).toHaveBeenLastCalledWith(650);
  });

  it('puts the list back on a click when all its rows show', () => {
    const { onResize, bar } = renderBar({ height: 650, room: 600, rows: 600 }, 650);
    fireEvent.pointerDown(bar, { pointerId: 1, clientY: 100 });
    fireEvent.pointerUp(bar, { pointerId: 1, clientY: 100 });
    expect(onResize).toHaveBeenLastCalledWith(null);
  });

  it('follows the pointer when dragged, from a row to all the rows, and a drag is not a click', () => {
    const { onResize, bar } = renderBar();
    fireEvent.pointerDown(bar, { pointerId: 1, clientY: 100 });
    fireEvent.pointerMove(bar, { pointerId: 1, clientY: 150 });
    expect(onResize).toHaveBeenLastCalledWith(250);
    fireEvent.pointerMove(bar, { pointerId: 1, clientY: 900 });
    expect(onResize).toHaveBeenLastCalledWith(650);
    fireEvent.pointerMove(bar, { pointerId: 1, clientY: -500 });
    expect(onResize).toHaveBeenLastCalledWith(94);
    fireEvent.pointerUp(bar, { pointerId: 1, clientY: -500 });
    expect(onResize).toHaveBeenCalledTimes(3);
  });

  it('takes a move of a pixel or two as a click', () => {
    const { onResize, bar } = renderBar();
    fireEvent.pointerDown(bar, { pointerId: 1, clientY: 100 });
    fireEvent.pointerMove(bar, { pointerId: 1, clientY: 102 });
    fireEvent.pointerUp(bar, { pointerId: 1, clientY: 102 });
    expect(onResize).toHaveBeenCalledTimes(1);
    expect(onResize).toHaveBeenLastCalledWith(650);
  });

  it('clicks with Enter and Space, moves a row with the arrows and puts the list back with Home', () => {
    const { onResize, bar } = renderBar();
    fireEvent.keyDown(bar, { key: 'Enter' });
    expect(onResize).toHaveBeenLastCalledWith(650);
    fireEvent.keyDown(bar, { key: ' ' });
    expect(onResize).toHaveBeenLastCalledWith(650);
    fireEvent.keyDown(bar, { key: 'ArrowDown' });
    expect(onResize).toHaveBeenLastCalledWith(244);
    fireEvent.keyDown(bar, { key: 'ArrowUp' });
    expect(onResize).toHaveBeenLastCalledWith(156);
    fireEvent.keyDown(bar, { key: 'Home' });
    expect(onResize).toHaveBeenLastCalledWith(null);
    fireEvent.keyDown(bar, { key: 'a' });
    expect(onResize).toHaveBeenCalledTimes(5);
  });

  it('goes no shorter than a row with the keys', () => {
    const { onResize, bar } = renderBar({ height: 100, room: 50, rows: 600 });
    fireEvent.keyDown(bar, { key: 'ArrowUp' });
    expect(onResize).toHaveBeenLastCalledWith(94);
  });

  it('tells screen readers how much of the list shows once moved', () => {
    const onResize = vi.fn();
    const block = { current: blockOf(LONG) };
    const { rerender } = render(
      <GrabBar name="Where it went" block={block} height={null} onResize={onResize} />,
    );
    const bar = screen.getByRole('separator', { name: 'Height of Where it went' });
    fireEvent.keyDown(bar, { key: 'ArrowDown' });
    rerender(<GrabBar name="Where it went" block={block} height={244} onResize={onResize} />);
    // 244 of the 650 it takes with every row
    expect(bar).toHaveAttribute('aria-valuenow', '38');
    expect(bar).toHaveAttribute('aria-valuetext', '38% of its rows show');
  });
});
