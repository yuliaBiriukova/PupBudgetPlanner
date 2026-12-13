import { UnstyledButton } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import { useState, type CSSProperties } from 'react';
import { moneyIn, type MonthLines } from '../../features/budget/budget';
import classes from '../../features/budget/Budget.module.css';
import tx from '../../features/transactions/TransactionsPage.module.css';
import { cx } from '../../shared/ui/cx';
import { freeOf, useVariant, type Free } from './free';
import f from './Free.module.css';

type Money = (amount: number) => string;

/** "4 373 ₴ free", or "4 627 ₴ over the budget" in the slip's red: in the slim bar next to "left", every variant. */
export function HeaderFree({ lines }: { lines: MonthLines }) {
  const sum = freeOf(lines);
  if (!sum) return null;
  const money = moneyIn(lines.currency);
  return sum.free < 0 ? (
    <span className={classes.slipOver}>{money(-sum.free)} over the budget</span>
  ) : (
    <span className={f.headerFree}>{money(sum.free)} free</span>
  );
}

/** What the plan is made of, for a sentence: "the plan, the jars and …". */
function madeOf(sum: Free, money: Money) {
  const parts = ['the plan'];
  if (sum.jars > 0) parts.push('the jars');
  const past = sum.pastPlan > 0 ? <b>{money(sum.pastPlan)} spent past the plan</b> : null;
  return { words: parts.join(', '), past };
}

/**
 * Variant 1, a line that does the sum: under the slip's bar, after the days to go, in place of "… isn't planned in any
 * group": "Free: 4 373 ₴ after the plan, the jars and 5 527 ₴ spent past the plan." Over the budget, in red, what it all
 * comes to.
 */
export function FreeLine({ sum, money }: { sum: Free; money: Money }) {
  const { words, past } = madeOf(sum, money);
  if (sum.free < 0)
    return (
      <span data-testid="month-free">
        <span className={cx(classes.slipOver, f.overText)}>
          Over the budget by <b>{money(-sum.free)}</b>
        </span>
        : {words}
        {past ? <> and {past}</> : null} come to {money(sum.budget - sum.free)}.
      </span>
    );
  return (
    <span data-testid="month-free">
      Free: <b>{money(sum.free)}</b> after {words}
      {past ? <> and {past}</> : null}.
    </span>
  );
}

/**
 * Variant 2, the slip ends like a receipt: below a torn line the sum in rows (the budget, less what's planned in groups,
 * for jars and spent past the plan) and Free at the bottom. On a phone it folds to the Free row; tapped, the rows open
 * above it.
 */
export function FreeReceipt({ sum, money }: { sum: Free; money: Money }) {
  const [open, setOpen] = useState(() => matchMedia('(min-width: 30em)').matches);
  const over = sum.free < 0;
  const minus = (amount: number) => `−${money(amount)}`;
  return (
    <div className={f.receipt} data-testid="month-free">
      {open && (
        <dl className={f.rows} id="free-sum">
          <div>
            <dt>Budget</dt>
            <dd>{money(sum.budget)}</dd>
          </div>
          <div>
            <dt>Planned in groups</dt>
            <dd>{minus(sum.planned)}</dd>
          </div>
          {sum.jars > 0 && (
            <div>
              <dt>Planned for jars</dt>
              <dd>{minus(sum.jars)}</dd>
            </div>
          )}
          {sum.pastPlan > 0 && (
            <div>
              <dt>
                Spent past the plan
                <span className={f.rowNote}>
                  {[
                    sum.outside > 0 ? `${money(sum.outside)} outside the plan` : null,
                    sum.overLines > 0 ? `${money(sum.overLines)} over budgets` : null,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </dt>
              <dd>{minus(sum.pastPlan)}</dd>
            </div>
          )}
        </dl>
      )}
      <UnstyledButton
        className={f.total}
        aria-expanded={open}
        aria-controls="free-sum"
        onClick={() => {
          setOpen(!open);
        }}
      >
        <span className={over ? classes.slipOver : undefined}>
          {over ? 'Over the budget by' : 'Free'}
        </span>
        <IconChevronDown
          size={16}
          stroke={1.7}
          className={f.chevron}
          data-open={open || undefined}
          aria-hidden
        />
        <span className={cx(f.totalAmount, over && classes.slipOver)}>
          {money(Math.abs(sum.free))}
        </span>
      </UnstyledButton>
    </div>
  );
}

/**
 * Variant 3, the bar shows it: the slip's bar is the month's budget, split into what was spent in the plan, what was
 * spent past it (striped), what's planned and not spent yet, and the free part (the empty track). Over the budget the
 * bar runs past a mark where the budget ends. A key under it names each part; Free (or Over the budget) at its end.
 */
export function FreeBar({ lines, sum }: { lines: MonthLines; sum: Free }) {
  const money = moneyIn(lines.currency);
  // The final prototype calls the striped part "Spent beyond the plan" (owner, 2026-12-13)
  const beyond = useVariant() === 'final';
  const spentIn = Math.max(0, lines.total.spent - sum.pastPlan);
  const notYet = Math.max(0, sum.planned + sum.jars - spentIn);
  const whole = Math.max(sum.budget, spentIn + sum.pastPlan + notYet);
  const width = (amount: number) => `${String((amount / whole) * 100)}%`;
  const over = sum.free < 0;
  const label = `Of the ${money(sum.budget)} budget: ${money(spentIn)} spent in the plan, ${money(sum.pastPlan)} spent ${beyond ? 'beyond' : 'past'} the plan, ${money(notYet)} still to spend, ${over ? `over the budget by ${money(-sum.free)}` : `${money(sum.free)} free`}.`;
  return (
    <>
      <div className={cx(tx.ratio, f.bar)} role="img" aria-label={label} data-testid="month-free">
        <span className={f.spentIn} style={{ '--part': width(spentIn) } as CSSProperties} />
        <span className={f.pastPlan} style={{ '--part': width(sum.pastPlan) } as CSSProperties} />
        <span className={f.notYet} style={{ '--part': width(notYet) } as CSSProperties} />
        {over && (
          <span className={f.budgetEnd} style={{ '--at': width(sum.budget) } as CSSProperties} />
        )}
      </div>
      <ul className={f.key} aria-hidden>
        <li>
          <span className={cx(f.swatch, f.spentIn)} />
          Spent in the plan <b>{money(spentIn)}</b>
        </li>
        {sum.pastPlan > 0 && (
          <li>
            <span className={cx(f.swatch, f.pastPlan)} />
            {beyond ? 'Spent beyond the plan' : 'Past the plan'} <b>{money(sum.pastPlan)}</b>
          </li>
        )}
        <li>
          <span className={cx(f.swatch, f.notYet)} />
          Still to spend <b>{money(notYet)}</b>
        </li>
        <li className={f.keyFree}>
          {over ? (
            <span className={cx(classes.slipOver, f.overText)}>
              Over the budget by <b>{money(-sum.free)}</b>
            </span>
          ) : (
            <>
              <span className={cx(f.swatch, f.freeSwatch)} />
              Free <b>{money(sum.free)}</b>
            </>
          )}
        </li>
      </ul>
    </>
  );
}
