import { Checkbox } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { Trans, useTranslation } from 'react-i18next';
import { moneyIn, monthName } from '../budget/budget';
import { familyMonthQuery, monthBudgetQuery } from '../budget/budgetApi';
import toBudget from '../budget/ToBudget.module.css';
import { useWhose } from '../family/whose';
import { nbuRate } from '../transactions/exchange';
import { ratesQuery } from '../transactions/transactionsApi';

interface TakeOutToBudgetProps {
  /** The amount typed, in the jar's currency; 0 while empty. */
  amount: number;
  /** The jar's currency: money in another one counts at today's NBU rate in the budget's. */
  currency: string;
  /** `YYYY-MM-DD`: today, the take-out's day, whose month's budget it raises. */
  date: string;
  /** A family jar raises the family's month, a person's own jar their own (I-053). */
  family: boolean;
  on: boolean;
  onChange: (on: boolean) => void;
}

/**
 * *Add to December's budget* on the jar's *Take out* window (I-053, the final prototype): a check box under the account,
 * with the budget's amounts in brackets as I-049's income box, "(97 000 ₴ → 102 000 ₴)". Ticked, it says nothing more
 * (owner, 2026-12-14). Off every time; nothing while that month isn't planned.
 */
export function TakeOutToBudget({
  amount,
  currency,
  date,
  family,
  on,
  onChange,
}: TakeOutToBudgetProps) {
  const { t } = useTranslation();
  const month = date.slice(0, 7);
  const { lens } = useWhose();
  const own = useQuery({ ...monthBudgetQuery(month), enabled: !family });
  const theirs = useQuery({ ...familyMonthQuery(month), enabled: family && lens });
  const rates = useQuery(ratesQuery(date));
  const data = family
    ? theirs.data?.inFamily && theirs.data.month.planned
      ? theirs.data.month
      : undefined
    : own.data?.planned
      ? own.data
      : undefined;
  if (data?.total == null) return null;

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
    <div className={toBudget.option} data-testid="take-out-to-budget">
      <Checkbox
        className={toBudget.box}
        label={
          <>
            {t('budget.toBudget.label', { month: monthName(month) })}{' '}
            {/* The brackets wrap as one piece, under the label on a phone */}
            <span className={toBudget.amounts} aria-live="polite">
              <Trans
                i18nKey={adds > 0 ? 'budget.toBudget.amounts' : 'budget.toBudget.amountsNow'}
                values={{ was: money(data.total), after: money(data.total + adds) }}
                components={{
                  num: <span className={toBudget.num} />,
                  after: <b className={toBudget.num} />,
                }}
              />
            </span>
          </>
        }
        checked={on}
        onChange={(event) => {
          onChange(event.currentTarget.checked);
        }}
      />
    </div>
  );
}
