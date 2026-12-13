import { Tooltip, VisuallyHidden } from '@mantine/core';
import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cx } from '../../shared/ui/cx';
import tx from '../transactions/TransactionsPage.module.css';
import { freeOf, moneyIn, type Free, type MonthLines } from './budget';
import classes from './Budget.module.css';
import f from './FreeBar.module.css';

/** Below zero as shown: a month over its budget by less than half a unit isn't "0 ₴ over". */
const isOver = (sum: Free) => Math.round(sum.free) < 0;

/**
 * The month's free money in the slim bar next to what's left (I-051): "4 373 ₴ free", or "4 627 ₴ over budget" in the
 * slip's red. Nothing for a month without a budget.
 */
export function SlimFree({ lines }: { lines: MonthLines }) {
  const { t } = useTranslation();
  const sum = freeOf(lines);
  if (!sum) return null;
  const money = moneyIn(lines.currency);
  return isOver(sum) ? (
    <span className={classes.slipOver} data-testid="slim-free">
      {t('budget.free.overShort', { amount: money(-sum.free) })}
    </span>
  ) : (
    <span className={f.slimFree} data-testid="slim-free">
      {t('budget.free.freeShort', { amount: money(sum.free) })}
    </span>
  );
}

/**
 * The slip's bar (I-051, final prototype): the month's budget split into what was spent in the plan, what was spent beyond
 * it (striped), what's planned and not spent yet, and the free part (the empty track). Over the budget the bar runs past a
 * mark where the budget ends. A key under it names each part with its amount, Free (or Over the budget by …) at its end,
 * each with a hint saying what it means.
 */
export function FreeBar({ lines, sum }: { lines: MonthLines; sum: Free }) {
  const { t } = useTranslation();
  const money = moneyIn(lines.currency);
  const whole = Math.max(sum.budget, sum.spentIn + sum.beyond + sum.notYet);
  const width = (amount: number) => `${String(whole > 0 ? (amount / whole) * 100 : 0)}%`;
  const over = isOver(sum);
  const hasBeyond = Math.round(sum.beyond) > 0;
  const jars = sum.jars > 0;
  const outside = Math.round(sum.outside) > 0;
  const overLines = Math.round(sum.overLines) > 0;
  const amounts = {
    budget: money(sum.budget),
    spentIn: money(sum.spentIn),
    beyond: money(sum.beyond),
    notYet: money(sum.notYet),
    free: money(Math.abs(sum.free)),
    jars: money(sum.jars),
    all: money(sum.budget - sum.free),
    outside: money(sum.outside),
    over: money(sum.overLines),
  };
  return (
    <>
      <div
        className={cx(tx.ratio, f.bar)}
        role="img"
        aria-label={t(over ? 'budget.free.barOver' : 'budget.free.bar', amounts)}
      >
        <span className={f.spentIn} style={{ '--part': width(sum.spentIn) } as CSSProperties} />
        <span className={f.beyond} style={{ '--part': width(sum.beyond) } as CSSProperties} />
        <span className={f.notYet} style={{ '--part': width(sum.notYet) } as CSSProperties} />
        {over && (
          <span className={f.budgetEnd} style={{ '--at': width(sum.budget) } as CSSProperties} />
        )}
      </div>
      <ul className={f.key} aria-label={t('budget.free.key')}>
        <KeyItem hint={t('budget.free.spentInHint')}>
          <span className={cx(f.swatch, f.spentIn)} />
          <span className={f.term}>{t('budget.free.spentIn')}</span> <b>{amounts.spentIn}</b>
        </KeyItem>
        {hasBeyond && (
          <KeyItem
            hint={
              outside && overLines
                ? t('budget.free.beyondHintBoth', amounts)
                : outside
                  ? t('budget.free.beyondHintOutside', amounts)
                  : t('budget.free.beyondHintOver', amounts)
            }
          >
            <span className={cx(f.swatch, f.beyond)} />
            <span className={f.term}>{t('budget.free.beyond')}</span> <b>{amounts.beyond}</b>
          </KeyItem>
        )}
        <KeyItem
          hint={jars ? t('budget.free.notYetHint_jars', amounts) : t('budget.free.notYetHint')}
        >
          <span className={cx(f.swatch, f.notYet)} />
          <span className={f.term}>{t('budget.free.notYet')}</span> <b>{amounts.notYet}</b>
        </KeyItem>
        {over ? (
          <KeyItem
            className={f.keyTotal}
            hint={
              jars ? t('budget.free.overHint_jars', amounts) : t('budget.free.overHint', amounts)
            }
            testId="month-free"
          >
            <span className={cx(classes.slipOver, f.overText)}>
              <span className={f.term}>{t('budget.free.over')}</span> <b>{amounts.free}</b>
            </span>
          </KeyItem>
        ) : (
          <KeyItem
            className={f.keyTotal}
            hint={jars ? t('budget.free.freeHint_jars') : t('budget.free.freeHint')}
            testId="month-free"
          >
            <span className={cx(f.swatch, f.freeSwatch)} />
            <span className={f.term}>{t('budget.free.free')}</span> <b>{amounts.free}</b>
          </KeyItem>
        )}
      </ul>
    </>
  );
}

/**
 * An item of the bar's key with its hint (owner, 2026-12-13): shown on hover, on keyboard focus and on a tap on a phone;
 * a screen reader reads it with the item. The dotted underline on its name says there is one.
 */
function KeyItem({
  hint,
  className,
  testId,
  children,
}: {
  hint: string;
  className?: string;
  testId?: string;
  children: ReactNode;
}) {
  return (
    <Tooltip
      label={hint}
      multiline
      w={260}
      withArrow
      position="bottom-start"
      events={{ hover: true, focus: true, touch: true }}
      classNames={{ tooltip: f.tip, arrow: f.tipArrow }}
    >
      <li className={cx(f.hinted, className)} tabIndex={0} data-testid={testId}>
        {children}
        <VisuallyHidden>{hint}</VisuallyHidden>
      </li>
    </Tooltip>
  );
}
