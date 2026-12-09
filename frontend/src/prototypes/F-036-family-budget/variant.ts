import { queryOptions } from '@tanstack/react-query';
import { createContext, useContext } from 'react';
import { budgetKey, toMonthBudget, type MonthBudgetData } from '../../features/budget/budgetApi';
import type { components } from '../../shared/api/schema';
import type { Edits, Split } from './familyBudgetData';

/** F-036's three directions: 1 the lens, 2 a switch on the page, 3 two runs on one page. */
export type Variant = 1 | 2 | 3;

export interface Prototype {
  variant: Variant;
  edits: Edits;
  splits: Record<string, Split>;
  familyIds: Set<string>;
}

export const PrototypeContext = createContext<Prototype | null>(null);

export function usePrototype(): Prototype {
  const value = useContext(PrototypeContext);
  if (!value) throw new Error('F-036 prototype outside its story');
  return value;
}

/** The family's month (`/api/budget/family` of the prototype's fake API); under the budget key, so a save reloads it. */
export const familyMonthQuery = (month: string) =>
  queryOptions({
    queryKey: [...budgetKey, 'family', month],
    queryFn: async ({ signal }): Promise<MonthBudgetData> => {
      const response = await fetch(`/api/budget/family?month=${month}`, { signal });
      if (!response.ok)
        throw new Error(`Couldn't load the family's budget: ${String(response.status)}`);
      return toMonthBudget((await response.json()) as components['schemas']['MonthBudget']);
    },
  });
