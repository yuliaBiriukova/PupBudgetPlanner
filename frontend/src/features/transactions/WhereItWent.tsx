import { UnstyledButton } from '@mantine/core';
import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { formatMoney } from '../../shared/format/money';
import { cx } from '../../shared/ui/cx';
import { FadingScrollArea } from '../../shared/ui/FadingScrollArea';
import { GrabBar } from '../../shared/ui/GrabBar';
import grab from '../../shared/ui/GrabBar.module.css';
import { useHidesRows } from '../../shared/ui/useHidesRows';
import { shareText } from './calendar';
import classes from './TransactionsPage.module.css';
import type { CategoryTotal } from './transactionsApi';

interface WhereItWentProps {
  /** The period's categories, largest first (the picked one left out of their filter). */
  categories: CategoryTotal[];
  currency: string;
  /** Income's own categories, in green: "Where it came from". */
  income: boolean;
  picked?: string;
  /** A tap on the picked one shows them all again. */
  onPick: (categoryId: string | undefined) => void;
  /**
   * `column`: the desktop's left column, the list scrolling inside it; `menu`: a sheet or a dropdown, with "All
   * categories" first.
   */
  place: 'column' | 'menu';
  /** In the column (I-052): its height once its grab bar has moved, `null` as it was. */
  height?: number | null;
  /** Its grab bar has moved (put back or not): the bar stays. */
  moved?: boolean;
  onResize?: (height: number | null) => void;
}

/**
 * Where it went (F-020, variant 5's bars): each category's amount and share of the period's spending, a bar as long
 * as its part of the largest. A tap shows only that category, in the calendar and the receipts too. In the desktop's
 * column a grab bar under it, while it hides rows or has been moved, makes it taller or shorter (I-052).
 */
export function WhereItWent({
  categories,
  currency,
  income,
  picked,
  onPick,
  place,
  height = null,
  moved = false,
  onResize,
}: WhereItWentProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const block = useRef<HTMLElement>(null);
  const [viewportRef, hides] = useHidesRows();
  if (!categories.length) return null;

  const sum = categories.reduce((total, category) => total + category.amount, 0);
  const max = categories[0]?.amount ?? 0;
  const title = t(income ? 'transactions.where.received' : 'transactions.where.spent');

  const bars = (
    <ul className={classes.bars}>
      {categories.map((category) => (
        <li key={category.categoryId}>
          <UnstyledButton
            className={classes.bar}
            aria-pressed={category.categoryId === picked}
            style={{
              '--width': `${(max > 0 ? Math.max(2, (category.amount / max) * 100) : 2).toFixed(1)}%`,
            }}
            onClick={() => {
              onPick(category.categoryId === picked ? undefined : category.categoryId);
            }}
          >
            <span className={classes.barName}>{category.name}</span>
            <span className={classes.barAmount}>{formatMoney(category.amount, currency)}</span>
            <span className={classes.barShare}>{shareText(category.amount, sum)}</span>
            <span className={classes.track} aria-hidden="true">
              <span />
            </span>
          </UnstyledButton>
        </li>
      ))}
    </ul>
  );

  if (place === 'menu') {
    return (
      <section
        className={classes.where}
        data-in-menu
        data-income={income || undefined}
        aria-label={title}
      >
        <UnstyledButton
          className={cx(classes.bar, classes.allBar)}
          aria-pressed={!picked}
          onClick={() => {
            onPick(undefined);
          }}
        >
          <span className={classes.barName}>{t('transactions.where.all')}</span>
          <span className={classes.barAmount}>{formatMoney(sum, currency)}</span>
        </UnstyledButton>
        {bars}
      </section>
    );
  }

  return (
    <section
      ref={block}
      className={cx(classes.where, grab.host)}
      style={height == null ? undefined : { height }}
      data-income={income || undefined}
      data-grown={height != null || undefined}
      aria-labelledby={titleId}
    >
      <h2 id={titleId}>{title}</h2>
      <FadingScrollArea className={classes.whereScroll} viewportRef={viewportRef}>
        {bars}
      </FadingScrollArea>
      {onResize && (hides || moved) && (
        <GrabBar name={title} block={block} height={height} onResize={onResize} />
      )}
    </section>
  );
}
