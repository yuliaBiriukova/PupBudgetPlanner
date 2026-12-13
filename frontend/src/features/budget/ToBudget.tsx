import { Checkbox, SegmentedControl } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { Trans, useTranslation } from 'react-i18next';
import { nbuRate } from '../transactions/exchange';
import { ratesQuery } from '../transactions/transactionsApi';
import { moneyIn, monthName } from './budget';
import type { MonthBudgetData } from './budgetApi';
import { useBudgetsToAdd, type ToBudgetValue } from './toBudgetData';
import classes from './ToBudget.module.css';

interface ToBudgetProps {
  /** The amount typed, in the account's currency; 0 while empty. */
  amount: number;
  /** The account's currency: an income in another one counts at the NBU rate of its day (I-042). */
  currency: string;
  /** `YYYY-MM-DD`: the income's day, its month's budget. */
  date: string;
  value: ToBudgetValue;
  onChange: (value: ToBudgetValue) => void;
  /** The income changed: its own earlier raise isn't counted twice. */
  editingId?: string;
}

/**
 * *Add to December's budget* (I-049, the final prototype) on the income form, right under the amount: a check box with
 * the budget's amounts in brackets, "(52 000 ₴ → 53 500 ₴)", the budget now in grey and with this income in the income
 * green. An income in another currency says, once on, what it adds at the NBU rate of its day. *Mine / Family* under
 * it when the family's month is planned too. Nothing for a month not planned.
 */
export function ToBudget({ amount, currency, date, value, onChange, editingId }: ToBudgetProps) {
  const { t } = useTranslation();
  const { month, whose, data, both } = useBudgetsToAdd(date, value);
  const rates = useQuery(ratesQuery(date));
  if (data?.total == null) return null;

  const budgetCurrency = data.totalCurrency ?? data.currency;
  const money = moneyIn(budgetCurrency);
  const was = budgetWithout(data, editingId);
  const rate =
    currency === budgetCurrency
      ? 1
      : rates.data
        ? nbuRate(currency, budgetCurrency, rates.data.rates)
        : null;
  const adds = rate == null ? 0 : Math.round(Math.max(0, amount) * rate);
  const set = (next: Partial<ToBudgetValue>) => {
    onChange({ ...value, ...next });
  };

  return (
    <div className={classes.option} data-testid="to-budget">
      <Checkbox
        className={classes.box}
        label={
          <>
            {t('budget.toBudget.label', { month: monthName(month) })}{' '}
            {/* The brackets wrap as one piece, under the label on a phone */}
            <span className={classes.amounts} aria-live="polite">
              <Trans
                i18nKey={adds > 0 ? 'budget.toBudget.amounts' : 'budget.toBudget.amountsNow'}
                values={{ was: money(was), after: money(was + adds) }}
                components={{
                  num: <span className={classes.num} />,
                  after: <b className={classes.num} />,
                }}
              />
            </span>
          </>
        }
        checked={value.on}
        onChange={(event) => {
          set({ on: event.currentTarget.checked });
        }}
      />
      {value.on && both && (
        <SegmentedControl
          aria-label={t('budget.toBudget.whose')}
          className={classes.whose}
          value={whose ?? 'Mine'}
          onChange={(next) => {
            set({ whose: next === 'Family' ? 'Family' : 'Mine' });
          }}
          data={[
            { value: 'Mine', label: t('budget.toBudget.mine') },
            { value: 'Family', label: t('budget.toBudget.family') },
          ]}
        />
      )}
      {value.on && adds > 0 && currency !== budgetCurrency && (
        <p className={classes.rate}>
          {t('budget.toBudget.rate', {
            amount: money(adds),
            day: dayjs(date).format('D MMMM'),
          })}
        </p>
      )}
    </div>
  );
}

/** The month's budget now, without what the income changed added to it already. */
function budgetWithout(data: MonthBudgetData, editingId: string | undefined) {
  const own = data.added.find((income) => income.id === editingId)?.amount ?? 0;
  return (data.total ?? 0) - own;
}
