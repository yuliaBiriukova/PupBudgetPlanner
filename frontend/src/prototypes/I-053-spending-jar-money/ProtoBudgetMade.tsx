import { Tooltip, VisuallyHidden } from '@mantine/core';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { AddedIncome, FamilyBudgetPerson } from '../../features/budget/budgetApi';
import classes from '../../features/budget/BudgetMade.module.css';
import type { TakenOut } from './spend';

/** What the month's budget is made of (I-049): the incomes added to it, and in the family's month who is who. */
export interface BudgetMadeOf {
  added: AddedIncome[];
  people?: FamilyBudgetPerson[];
}

interface MadeTipProps extends BudgetMadeOf {
  /** The month's budget, the incomes added in it, in its own currency. */
  budget: number;
  money: (amount: number) => string;
  /** The figure, as the slip's words give it (`<total>` in "Left of <total>…</total>"). */
  children?: ReactNode;
  /** I-053 prototype: the money taken out of jars and added to the month's budget. */
  takenOut?: TakenOut[];
}

/**
 * The budget's figure in the slip's "Left of 52 000 ₴" (I-049, the final prototype): underlined with dots, as the I-051
 * key's items, with a hint on hover (the "?" pointer), on keyboard focus and on a tap: what was planned, each income
 * added and the budget. A screen reader hears it as a sum. Without an income added the figure is plain.
 */
export function MadeTip({ added, people, budget, money, children, takenOut = [] }: MadeTipProps) {
  const { t } = useTranslation();
  if (added.length === 0 && takenOut.length === 0) return <>{children}</>;
  const planned =
    budget -
    added.reduce((sum, income) => sum + income.amount, 0) -
    takenOut.reduce((sum, item) => sum + item.amount, 0);
  const what = (income: AddedIncome) => {
    if (income.category)
      return income.note
        ? t('budget.made.income', { category: income.category, note: income.note })
        : t('budget.made.incomeNoNote', { category: income.category });
    // Someone else's income kept from the family: whose, not what
    const person = people?.find((item) => item.id === income.personId);
    return person ? t('budget.made.someones', { name: person.name }) : t('budget.made.kept');
  };
  const said = t('budget.made.said', {
    planned: money(planned),
    parts: [
      ...added.map((income) =>
        t('budget.made.part', {
          amount: money(income.amount),
          what: income.category ? (income.note ?? income.category) : what(income),
        }),
      ),
      ...takenOut.map((item) => `${money(item.amount)} taken out of ${item.jarName}`),
    ].join(' + '),
    budget: money(budget),
  });
  return (
    <Tooltip
      label={
        <dl className={classes.sum}>
          <div>
            <dt>{t('budget.made.planned')}</dt>
            <dd>{money(planned)}</dd>
          </div>
          {added.map((income) => (
            <div key={income.id}>
              <dt>{what(income)}</dt>
              <dd className={classes.plus}>+ {money(income.amount)}</dd>
            </div>
          ))}
          {takenOut.map((item) => (
            <div key={item.id}>
              <dt>Taken out of {item.jarName}</dt>
              <dd className={classes.plus}>+ {money(item.amount)}</dd>
            </div>
          ))}
          <div className={classes.total}>
            <dt>{t('budget.made.budget')}</dt>
            <dd>{money(budget)}</dd>
          </div>
        </dl>
      }
      position="bottom-start"
      withArrow
      events={{ hover: true, focus: true, touch: true }}
      classNames={{ tooltip: classes.tip, arrow: classes.tipArrow }}
    >
      <span className={classes.figure} tabIndex={0} data-testid="budget-made">
        <span aria-hidden="true">{children}</span>
        <VisuallyHidden>{said}</VisuallyHidden>
      </span>
    </Tooltip>
  );
}
