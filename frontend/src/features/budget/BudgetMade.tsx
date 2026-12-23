import { Tooltip, VisuallyHidden } from '@mantine/core';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { moneyIn } from './budget';
import type { AddedIncome, FamilyBudgetPerson, NotCountedExpense } from './budgetApi';
import classes from './BudgetMade.module.css';

/**
 * What the month's budget is made of (I-049): the incomes added to it and the money taken out of jars to spend (I-053),
 * and in the family's month who is who.
 */
export interface BudgetMadeOf {
  added: AddedIncome[];
  people?: FamilyBudgetPerson[];
  /** I-053: the month's expenses left out of its budget. */
  notCounted?: NotCountedExpense[];
  /**
   * I-060: the budget as planned, in `plannedCurrency`, when the budget is summed in another currency (a hryvnia gift
   * in a dollar budget): then the hint lists each part in its own currency.
   */
  plannedTotal?: number | null;
  plannedCurrency?: string | null;
}

interface MadeTipProps extends BudgetMadeOf {
  /** The month's budget, the incomes added in it, in its own currency. */
  budget: number;
  money: (amount: number) => string;
  /** The figure, as the slip's words give it (`<total>` in "Left of <total>…</total>"). */
  children?: ReactNode;
}

/**
 * The budget's figure in the slip's "Left of 52 000 ₴" (I-049, the final prototype): underlined with dots, as the I-051
 * key's items, with a hint on hover (the "?" pointer), on keyboard focus and on a tap: what was planned, each income
 * added, each jar's money taken out to spend ("Taken out of New laptop", I-053) and the budget. A screen reader hears it
 * as a sum. With nothing added the figure is plain. I-060: a budget summed in another currency than the one it was
 * planned in lists each part in its own ("Planned $1 300, Gifts + 2 000 ₴, Budget 55 755 ₴").
 */
export function MadeTip({
  added,
  people,
  budget,
  money,
  plannedTotal,
  plannedCurrency,
  children,
}: MadeTipProps) {
  const { t } = useTranslation();
  if (added.length === 0) return <>{children}</>;
  const own = plannedCurrency != null && plannedTotal != null;
  const planned = own
    ? plannedTotal
    : budget - added.reduce((sum, income) => sum + income.amount, 0);
  const plannedMoney = own ? moneyIn(plannedCurrency) : money;
  const partMoney = (income: AddedIncome) =>
    own && income.currency ? moneyIn(income.currency)(income.original) : money(income.amount);
  const what = (income: AddedIncome) => {
    if (income.jar) return t('budget.made.takenOut', { jar: income.jar });
    if (income.category)
      return income.note
        ? t('budget.made.income', { category: income.category, note: income.note })
        : t('budget.made.incomeNoNote', { category: income.category });
    // Someone else's income kept from the family, or money from their own jar, which the family doesn't see: whose,
    // not what
    const person = people?.find((item) => item.id === income.personId);
    if (income.fromJar)
      return person
        ? t('budget.made.someonesJar', { name: person.name })
        : t('budget.made.keptJar');
    return person ? t('budget.made.someones', { name: person.name }) : t('budget.made.kept');
  };
  const said = t('budget.made.said', {
    planned: plannedMoney(planned),
    parts: added
      .map((income) =>
        t('budget.made.part', {
          amount: partMoney(income),
          what: income.jar
            ? t('budget.made.takenOutPart', { jar: income.jar })
            : income.category
              ? (income.note ?? income.category)
              : what(income),
        }),
      )
      .join(' + '),
    budget: money(budget),
  });
  return (
    <Tooltip
      label={
        <dl className={classes.sum}>
          <div>
            <dt>{t('budget.made.planned')}</dt>
            <dd>{plannedMoney(planned)}</dd>
          </div>
          {added.map((income) => (
            <div key={income.id}>
              <dt>{what(income)}</dt>
              <dd className={classes.plus}>+ {partMoney(income)}</dd>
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

/**
 * Beside the slip's *Spent*, as "15 000 ₴ into jars" (I-053, the final prototype): "34 000 ₴ not counted", underlined
 * with dots, with a hint listing the expenses left out of the budget and their sum, *Still in reports*. Nothing while
 * every expense counts.
 */
export function NotCountedAside({
  notCounted,
  money,
}: {
  notCounted: NotCountedExpense[];
  money: (amount: number) => string;
}) {
  const { t } = useTranslation();
  if (notCounted.length === 0) return null;
  const sum = notCounted.reduce((all, expense) => all + expense.amount, 0);
  return (
    <Tooltip
      label={
        <dl className={classes.sum}>
          {notCounted.map((expense) => (
            <div key={expense.id}>
              <dt>{expense.note ?? expense.category ?? t('budget.notCounted.expense')}</dt>
              <dd>{money(expense.amount)}</dd>
            </div>
          ))}
          <div className={classes.total}>
            <dt>{t('budget.notCounted.total')}</dt>
            <dd>{money(sum)}</dd>
          </div>
        </dl>
      }
      position="bottom-start"
      withArrow
      events={{ hover: true, focus: true, touch: true }}
      classNames={{ tooltip: classes.tip, arrow: classes.tipArrow }}
    >
      <span className={classes.figure} tabIndex={0} data-testid="month-not-counted">
        {t('budget.notCounted.aside', { amount: money(sum) })}
      </span>
    </Tooltip>
  );
}
