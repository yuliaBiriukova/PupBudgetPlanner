import { UnstyledButton } from '@mantine/core';
import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { formatMoney } from '../../shared/format/money';
import { cx } from '../../shared/ui/cx';
import { FadingScrollArea } from '../../shared/ui/FadingScrollArea';
import { shareText } from '../../features/transactions/calendar';
import { BlockHead, ExpandButton, Resizer, SeeAll } from './Expand';
import expand from './Expand.module.css';
import { roomOf } from './roomOf';
import { useHidesRows } from './useHidesRows';
import { useVariant } from './variant';
import classes from '../../features/transactions/TransactionsPage.module.css';
import type { CategoryTotal } from '../../features/transactions/transactionsApi';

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
  /** I-052 variant 1: it has the column, the Budget box and the calendar put away. */
  open?: boolean;
  onOpen?: (open: boolean) => void;
  /** Final prototype: its height once its bar has moved, `null` as it was. */
  height?: number | null;
  onResize?: (height: number | null) => void;
}

/**
 * Where it went (F-020, variant 5's bars): each category's amount and share of the period's spending, a bar as long
 * as its part of the largest. A tap shows only that category, in the calendar and the receipts too.
 */
export function WhereItWent({
  categories,
  currency,
  income,
  picked,
  onPick,
  place,
  open = false,
  onOpen,
  height = null,
  onResize,
}: WhereItWentProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const variant = useVariant();
  const [viewportRef, hides] = useHidesRows();
  const section = useRef<HTMLElement>(null);
  if (!categories.length) return null;

  const sum = categories.reduce((total, category) => total + category.amount, 0);
  const max = categories[0]?.amount ?? 0;
  const title = t(income ? 'transactions.where.received' : 'transactions.where.spent');

  const barsOf = (onRow?: () => void) => (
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
              onRow?.();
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
  const bars = barsOf();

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
      ref={section}
      className={cx(classes.where, variant === 'final' && expand.sized)}
      style={height == null ? undefined : { height, flex: 'none' }}
      data-income={income || undefined}
      aria-labelledby={titleId}
    >
      <BlockHead title={<h2 id={titleId}>{title}</h2>}>
        {variant === 1 && onOpen && (open || hides) ? (
          <ExpandButton
            open={open}
            name={title}
            onClick={() => {
              onOpen(!open);
            }}
          />
        ) : variant === 2 && hides ? (
          <SeeAll count={categories.length} title={title}>
            {(close) => barsOf(close)}
          </SeeAll>
        ) : null}
      </BlockHead>
      <FadingScrollArea className={classes.whereScroll} viewportRef={viewportRef}>
        {bars}
      </FadingScrollArea>
      {variant === 'final' && onResize && (hides || height != null) && (
        <Resizer
          name={title}
          height={height}
          measure={() => roomOf(section.current)}
          onResize={onResize}
        />
      )}
    </section>
  );
}
