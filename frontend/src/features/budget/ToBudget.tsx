import { Checkbox } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { ratesQuery } from '../transactions/transactionsApi';
import { RaisesLabel } from './BudgetRaises';
import { raiseOf, useBudgetsToAdd } from './toBudgetData';
import classes from './ToBudget.module.css';

interface ToBudgetProps {
  /** The amount typed, in the account's currency; 0 while empty. */
  amount: number;
  /** The account's currency: an income in another one counts at the NBU rate of its day (I-042). */
  currency: string;
  /** `YYYY-MM-DD`: the income's day, its month's budgets. */
  date: string;
  /** Off on every new income (owner, Q 3); on when changing one added. */
  on: boolean;
  onChange: (on: boolean) => void;
  /** The income changed: its own earlier raise isn't counted twice. */
  editingId?: string;
}

/**
 * *Add to December's budget* (I-049, the final prototype) on the income form, right under the amount: a check box with
 * the budget's amounts in brackets, "(52 000 ₴ → 53 500 ₴)", the budget now in grey and with this income in the income
 * green. It raises every month planned, the person's own and the family's (the owner's review of PR #148, 2026-12-14):
 * with both, "Add to December's budgets", *Yours* and *The family's* on lines of their own. An income in another
 * currency says, once on, what it adds at the NBU rate of its day. Nothing while no month is planned.
 */
export function ToBudget({ amount, currency, date, on, onChange, editingId }: ToBudgetProps) {
  const { t } = useTranslation();
  const { month, mine, theirs } = useBudgetsToAdd(date);
  const rates = useQuery(ratesQuery(date));
  if (!mine && !theirs) return null;

  const raise = (data: NonNullable<typeof mine>) =>
    raiseOf(data, amount, currency, rates.data?.rates, editingId);
  const raises = { mine: mine && raise(mine), theirs: theirs && raise(theirs) };
  // What it adds at the day's rate, once a budget in another currency (I-042)
  const atRate = [raises.mine, raises.theirs].filter(
    (item, index, all) =>
      item &&
      item.adds > 0 &&
      item.currency !== currency &&
      all.findIndex((other) => other?.currency === item.currency) === index,
  );

  return (
    <div className={classes.option} data-testid="to-budget">
      <Checkbox
        className={classes.box}
        label={<RaisesLabel month={month} mine={raises.mine} theirs={raises.theirs} />}
        checked={on}
        onChange={(event) => {
          onChange(event.currentTarget.checked);
        }}
      />
      {on &&
        atRate.map(
          (item) =>
            item && (
              <p key={item.currency} className={classes.rate}>
                {t('budget.toBudget.rate', {
                  amount: item.money(item.adds),
                  day: dayjs(date).format('D MMMM'),
                })}
              </p>
            ),
        )}
    </div>
  );
}
