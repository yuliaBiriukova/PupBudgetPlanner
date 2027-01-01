import { Checkbox } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useHeld } from '../../shared/ui/useHeld';
import { RaisesLabel } from '../budget/BudgetRaises';
import toBudget from '../budget/ToBudget.module.css';
import { raiseOf, useBudgetsToAdd } from '../budget/toBudgetData';
import { ratesQuery } from '../transactions/transactionsApi';

interface TakeOutToBudgetProps {
  /** The amount typed, in the jar's currency; 0 while empty. */
  amount: number;
  /** The jar's currency: money in another one counts at today's NBU rate in each budget's. */
  currency: string;
  /** `YYYY-MM-DD`: today, the take-out's day, whose month's budgets it raises. */
  date: string;
  on: boolean;
  /** The take-out is being saved: the budgets stay as they were (B-047). */
  saving: boolean;
  onChange: (on: boolean) => void;
}

/**
 * *Add to December's budget* on the jar's *Take out* window (I-053, the final prototype): a check box under the account,
 * with the budget's amounts in brackets as I-049's income box, "(97 000 ₴ → 102 000 ₴)". Ticked, it says nothing more
 * (owner, 2026-12-14). It raises the person's own month and the family's, each while it is planned, whichever jar the
 * money comes from (the owner's review, 2026-12-14): with both planned it says so, "Add to December's budgets", each
 * budget on a line of its own, *Yours* and *The family's*. Off every time; nothing while neither month is planned.
 */
export function TakeOutToBudget({
  amount,
  currency,
  date,
  on,
  saving,
  onChange,
}: TakeOutToBudgetProps) {
  const budgets = useBudgetsToAdd(date);
  const { month } = budgets;
  const mine = useHeld(budgets.mine, saving);
  const theirs = useHeld(budgets.theirs, saving);
  const rates = useQuery(ratesQuery(date));
  if (!mine && !theirs) return null;
  const raise = (data: NonNullable<typeof mine>) =>
    raiseOf(data, amount, currency, rates.data?.rates);

  return (
    <div className={toBudget.option} data-testid="take-out-to-budget">
      <Checkbox
        className={toBudget.box}
        label={
          <RaisesLabel month={month} mine={mine && raise(mine)} theirs={theirs && raise(theirs)} />
        }
        checked={on}
        onChange={(event) => {
          onChange(event.currentTarget.checked);
        }}
      />
    </div>
  );
}
