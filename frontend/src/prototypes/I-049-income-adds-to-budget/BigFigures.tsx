import { Tooltip, VisuallyHidden } from '@mantine/core';
import classes from '../../features/budget/Budget.module.css';
import { moneyIn } from '../../features/budget/budget';
import tx from '../../features/transactions/TransactionsPage.module.css';
import { cx } from '../../shared/ui/cx';
import { useAdded } from './added';
import big from './BigFigures.module.css';
import s from './BudgetMade.module.css';

const money = moneyIn('UAH');

interface BigFiguresProps {
  month: string;
  /** What's left of the budget; below zero over it. */
  left: number;
  spent: number;
  /** Put into jars this month (I-043), said under Spent. */
  intoJars: number;
  /** The month's income so far. */
  income?: number;
  past: boolean;
}

/**
 * The other slip of the final prototype (owner, 2026-12-13: "What if we make Planned as a big number, and also
 * Income?"): four big figures, Left and Spent as today, then Planned (the month's budget) and Income. "Left of 52 000 ₴"
 * becomes "Left"; the income line under the bar goes, its "to come" or "more than planned" under Income. Planned has the
 * budget's sum as its hint, as the final prototype's figure. Two by two.
 */
export function BigFigures({ month, left, spent, intoJars, income, past }: BigFiguresProps) {
  const { added, planned, sum } = useAdded(month);
  const budget = planned + sum;
  const over = left < 0;
  const diff = income == null ? 0 : Math.round(income) - Math.round(budget);
  return (
    <dl className={cx(tx.figures, big.figures)}>
      <div>
        <dt>{over ? 'Over' : past ? 'Not spent' : 'Left'}</dt>
        <dd className={over ? classes.slipOver : undefined}>
          <span data-testid="month-left">{money(Math.abs(left))}</span>
        </dd>
      </div>
      <div>
        <dt>Spent</dt>
        <dd>
          {money(spent)}
          {intoJars > 0 && <span className={big.about}>{money(intoJars)} into jars</span>}
        </dd>
      </div>
      <Planned budget={budget} planned={planned} added={added} />
      {income != null && (
        <div data-testid="month-income">
          <dt>{past ? 'Income' : 'Income so far'}</dt>
          <dd>
            {money(income)}
            {diff > 0 ? (
              <span className={cx(big.about, big.more)}>{money(diff)} more than planned</span>
            ) : (
              diff < 0 && (
                <span className={big.about}>
                  {money(-diff)} {past ? 'less than planned' : 'to come'}
                </span>
              )
            )}
          </dd>
        </div>
      )}
    </dl>
  );
}

/** Planned, big, with the budget's sum as its hint once an income was added: on hover (the "?" pointer), focus or a tap. */
function Planned({
  budget,
  planned,
  added,
}: {
  budget: number;
  planned: number;
  added: ReturnType<typeof useAdded>['added'];
}) {
  if (added.length === 0)
    return (
      <div>
        <dt>Planned</dt>
        <dd>{money(budget)}</dd>
      </div>
    );
  const said = `${money(planned)} planned + ${added
    .map((income) => `${money(income.amount)} ${income.note ?? income.category}`)
    .join(' + ')} = ${money(budget)}`;
  return (
    <Tooltip
      label={
        <dl className={s.tipSum}>
          <div>
            <dt>Planned</dt>
            <dd>{money(planned)}</dd>
          </div>
          {added.map((income) => (
            <div key={income.id}>
              <dt>
                {income.category}
                {income.note ? `, ${income.note}` : ''}
              </dt>
              <dd className={s.plus}>+ {money(income.amount)}</dd>
            </div>
          ))}
          <div className={s.sumTotal}>
            <dt>Budget</dt>
            <dd>{money(budget)}</dd>
          </div>
        </dl>
      }
      position="bottom-start"
      withArrow
      events={{ hover: true, focus: true, touch: true }}
      classNames={{ tooltip: s.tip, arrow: s.sumArrow }}
    >
      <div className={big.hinted} tabIndex={0} data-testid="budget-made">
        <dt>
          <span className={big.term}>Planned</span>
        </dt>
        <dd>
          {money(budget)}
          <VisuallyHidden>{said}</VisuallyHidden>
        </dd>
      </div>
    </Tooltip>
  );
}
