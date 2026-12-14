import { useQuery } from '@tanstack/react-query';
import type { components } from '../../shared/api/schema';
import { useWhose } from '../family/whose';
import { familyMonthQuery, monthBudgetQuery } from './budgetApi';

/** Whose month's budget an income raises (I-049): the person's own, or the family's. */
export type Whose = Exclude<components['schemas']['AddedToBudget'], null>;

/** The form's choice: off on every new income (owner, Q 3); *Mine* first when the family's month is planned too. */
export interface ToBudgetValue {
  on: boolean;
  whose: Whose;
}

/**
 * The budgets an income on `date` can be added to (I-049): the person's month's and the family's, each only while that
 * month is planned (Q 4). `whose` is the one the form's choice comes to: the only one planned, or the one picked.
 */
export function useBudgetsToAdd(date: string, value: ToBudgetValue) {
  const month = date.slice(0, 7);
  const { lens } = useWhose();
  const own = useQuery(monthBudgetQuery(month));
  const family = useQuery({ ...familyMonthQuery(month), enabled: lens });
  const mine = own.data?.planned ? own.data : undefined;
  const theirs =
    lens && family.data?.inFamily && family.data.month.planned ? family.data.month : undefined;
  const whose: Whose | null =
    mine && theirs ? value.whose : mine ? 'Mine' : theirs ? 'Family' : null;
  const data = whose === 'Family' ? theirs : whose === 'Mine' ? mine : undefined;
  return { month, whose, data, both: !!mine && !!theirs };
}
