import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../../app/AppProviders';
import { addDays, mondayOf, today } from './days';
import { WeekStrip } from './WeekStrip';

const thisWeek = mondayOf(today());
const lastWeek = addDays(thisWeek, -7);

function strip(week: string) {
  const onChange = vi.fn();
  const onWeekChange = vi.fn();
  render(
    <AppProviders env="test">
      <WeekStrip value={lastWeek} onChange={onChange} week={week} onWeekChange={onWeekChange} />
    </AppProviders>,
  );
  return { onChange, onWeekChange, row: screen.getByRole('radiogroup') };
}

/** Presses the row, moves by each of `path` and lets go; a finger unless told. */
function swipe(row: Element, path: [x: number, y: number][], pointerType = 'touch') {
  const at = ([x, y]: [number, number]) => ({
    pointerId: 1,
    pointerType,
    clientX: 200 + x,
    clientY: 100 + y,
  });
  fireEvent.pointerDown(row, at([0, 0]));
  for (const point of path) fireEvent.pointerMove(row, at(point));
  fireEvent.pointerUp(row, at(path.at(-1) ?? [0, 0]));
}

describe('WeekStrip swipe (I-062)', () => {
  it('shows the week before on a swipe right and the week after on a swipe left', () => {
    const { row, onChange, onWeekChange } = strip(lastWeek);
    swipe(row, [
      [20, 2],
      [80, 4],
    ]);
    expect(onWeekChange).toHaveBeenLastCalledWith(addDays(lastWeek, -7));
    swipe(row, [
      [-20, 2],
      [-80, 4],
    ]);
    expect(onWeekChange).toHaveBeenLastCalledWith(thisWeek);
    expect(onWeekChange).toHaveBeenCalledTimes(2);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('follows the finger by half, and only gives a little past this week', () => {
    const { row, onWeekChange } = strip(thisWeek);
    const finger = { pointerId: 1, pointerType: 'touch', clientY: 100 };
    fireEvent.pointerDown(row, { ...finger, clientX: 200 });
    fireEvent.pointerMove(row, { ...finger, clientX: 240 });
    expect(row.style.transform).toBe('translateX(20px)');
    fireEvent.pointerMove(row, { ...finger, clientX: 100 });
    expect(row.style.transform).toBe('translateX(-15px)');
    fireEvent.pointerUp(row, { ...finger, clientX: 100 });
    expect(row.style.transform).toBe('');
    expect(onWeekChange).not.toHaveBeenCalled();
  });

  it.each<[string, [number, number][], string]>([
    ['a short swipe', [[40, 0]], 'touch'],
    [
      'a swipe down',
      [
        [4, 20],
        [90, 60],
      ],
      'touch',
    ],
    ['a mouse', [[90, 0]], 'mouse'],
  ])('stays on %s', (_, path, pointerType) => {
    const { row, onWeekChange } = strip(lastWeek);
    swipe(row, path, pointerType);
    expect(onWeekChange).not.toHaveBeenCalled();
  });

  it('doesn’t pick the day under a swipe, and picks the next one tapped', async () => {
    const { row, onChange } = strip(lastWeek);
    const day = screen.getAllByRole('radio')[2];
    if (!day) throw new Error('no day');
    swipe(day, [[80, 0]]);
    fireEvent.click(day);
    expect(onChange).not.toHaveBeenCalled();

    // A swipe the browser gave no click for: the next tap still counts
    swipe(row, [[80, 0]]);
    await userEvent.click(day);
    expect(onChange).toHaveBeenCalledExactlyOnceWith(addDays(lastWeek, 2));
  });
});
