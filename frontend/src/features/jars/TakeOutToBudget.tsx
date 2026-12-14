import { Checkbox } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { Trans, useTranslation } from 'react-i18next';
import { moneyIn, monthName } from '../budget/budget';
import { familyMonthQuery, monthBudgetQuery, type MonthBudgetData } from '../budget/budgetApi';
import toBudget from '../budget/ToBudget.module.css';
import { useWhose } from '../family/whose';
import { nbuRate } from '../transactions/exchange';
import { ratesQuery } from '../transactions/transactionsApi';
import classes from './TakeOutToBudget.module.css';

interface TakeOutToBudgetProps {
  /** The amount typed, in the jar's currency; 0 while empty. */
  amount: number;
  /** The jar's currency: money in another one counts at today's NBU rate in each budget's. */
  currency: string;
  /** `YYYY-MM-DD`: today, the take-out's day, whose month's budgets it raises. */
  date: string;
  on: boolean;
  onChange: (on: boolean) => void;
}

/**
 * *Add to December's budget* on the jar's *Take out* window (I-053, the final prototype): a check box under the account,
 * with the budget's amounts in brackets as I-049's income box, "(97 000 ₴ → 102 000 ₴)". Ticked, it says nothing more
 * (owner, 2026-12-14). It raises the person's own month and the family's, each while it is planned, whichever jar the
 * money comes from (the owner's review, 2026-12-14): with both planned it says so, "Add to December's budgets", each
 * budget on a line of its own, *Yours* and *The family's*. Off every time; nothing while neither month is planned.
 */
export function TakeOutToBudget({ amount, currency, date, on, onChange }: TakeOutToBudgetProps) {
  const { t } = useTranslation();
  const month = date.slice(0, 7);
  const { lens } = useWhose();
  const own = useQuery(monthBudgetQuery(month));
  const theirs = useQuery({ ...familyMonthQuery(month), enabled: lens });
  const rates = useQuery(ratesQuery(date));
  const mine = own.data?.planned && own.data.total != null ? own.data : undefined;
  const family =
    lens && theirs.data?.inFamily && theirs.data.month.planned && theirs.data.month.total != null
      ? theirs.data.month
      : undefined;
  const either = mine ?? family;
  if (!either) return null;

  /** "(2 990 ₴ → 3 890 ₴)": the budget now and with this money, in the budget's own currency. */
  const amounts = (data: MonthBudgetData) => {
    const total = data.total ?? 0;
    const budgetCurrency = data.totalCurrency ?? data.currency;
    const money = moneyIn(budgetCurrency);
    const rate =
      currency === budgetCurrency
        ? 1
        : rates.data
          ? nbuRate(currency, budgetCurrency, rates.data.rates)
          : null;
    const adds = rate == null ? 0 : Math.round(Math.max(0, amount) * rate);
    return (
      // The brackets wrap as one piece, under the label on a phone
      <span className={toBudget.amounts}>
        <Trans
          i18nKey={adds > 0 ? 'budget.toBudget.amounts' : 'budget.toBudget.amountsNow'}
          values={{ was: money(total), after: money(total + adds) }}
          components={{
            num: <span className={toBudget.num} />,
            after: <b className={toBudget.num} />,
          }}
        />
      </span>
    );
  };

  return (
    <div className={toBudget.option} data-testid="take-out-to-budget">
      <Checkbox
        className={toBudget.box}
        label={
          mine && family ? (
            <>
              {t('budget.toBudget.labelBoth', { month: monthName(month) })}
              <span className={classes.budgets} aria-live="polite">
                <span data-testid="take-out-to-mine">
                  {t('budget.toBudget.yours')} {amounts(mine)}
                </span>
                <span data-testid="take-out-to-family">
                  {t('budget.toBudget.theFamilys')} {amounts(family)}
                </span>
              </span>
            </>
          ) : (
            <>
              {t('budget.toBudget.label', { month: monthName(month) })}{' '}
              <span aria-live="polite">{amounts(either)}</span>
            </>
          )
        }
        checked={on}
        onChange={(event) => {
          onChange(event.currentTarget.checked);
        }}
      />
    </div>
  );
}
