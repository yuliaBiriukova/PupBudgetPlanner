import { createContext, useContext } from 'react';
import type { PlanScope } from './budgetApi';

/**
 * Whose plan the Budget page shows and its dialogs change (F-036): your own, or with the lens on Family the family's.
 * Outside the page (tests, stories of a dialog) your own.
 */
export const PlanScopeContext = createContext<PlanScope>('me');

export function usePlanScope(): PlanScope {
  return useContext(PlanScopeContext);
}
