import { describe, expect, it } from 'vitest';
import { foldDayOf, heatOf, isOutside, monthGrid, shareText, shortAmount } from './calendar';

describe('the spending calendar', () => {
  it('colours the days by the month’s quarters, so one rent day doesn’t wash out the rest', () => {
    const heat = heatOf(
      new Map([
        ['2026-10-01', 19000],
        ['2026-10-02', 79],
        ['2026-10-03', 514],
        ['2026-10-04', 990],
        ['2026-10-05', 0],
      ]),
    );

    expect([79, 514, 990, 19000].map(heat)).toEqual([1, 2, 3, 4]);
    expect(heat(0)).toBe(0);
  });

  it('shows whole weeks, Monday to Sunday, with the neighbour months’ days', () => {
    // 1 October 2026 is a Thursday, the 31st a Saturday
    const october = monthGrid('2026-10');

    expect(october).toHaveLength(35);
    expect(october.slice(0, 4)).toEqual(['2026-09-28', '2026-09-29', '2026-09-30', '2026-10-01']);
    expect(october.slice(-2)).toEqual(['2026-10-31', '2026-11-01']);
  });

  it('adds no neighbour days to a month that starts on a Monday and ends on a Sunday', () => {
    // February 2027: Monday 1st to Sunday 28th
    const february = monthGrid('2027-02');

    expect(february).toHaveLength(28);
    expect(february[0]).toBe('2027-02-01');
    expect(february.at(-1)).toBe('2027-02-28');
  });

  it('tells the neighbour months’ days from the month’s own', () => {
    expect(isOutside('2026-11', '2026-11-30')).toBe(false);
    expect(isOutside('2026-11', '2026-12-01')).toBe(true);
    expect(isOutside('2026-11', '2026-10-31')).toBe(true);
  });

  it('folds to the picked day’s week, else today’s, else the month’s last day with transactions', () => {
    expect(foldDayOf('2026-10', '2026-10-10', [], '2026-10-29')).toBe('2026-10-10');
    expect(foldDayOf('2026-10', undefined, [], '2026-10-29')).toBe('2026-10-29');
    expect(foldDayOf('2026-09', undefined, ['2026-09-02', '2026-09-27'], '2026-10-29')).toBe(
      '2026-09-27',
    );
    expect(foldDayOf('2026-08', undefined, [], '2026-10-29')).toBe('2026-08-31');
  });

  it('writes shares and short amounts as the prototype', () => {
    expect(shareText(18000, 54813)).toBe('33%');
    expect(shareText(199, 54813)).toBe('<1%');
    expect(shareText(0, 0)).toBe('0%');
    expect(shortAmount(455)).toBe('455');
    expect(shortAmount(2338)).toBe('2 338');
    expect(shortAmount(19034)).toBe('19k');
  });
});
