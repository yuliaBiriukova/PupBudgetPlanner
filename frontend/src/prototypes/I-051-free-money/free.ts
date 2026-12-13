import { createContext, useContext } from 'react';
import { inMonthOf, type MonthLines } from '../../features/budget/budget';

/**
 * I-051's three directions for the month's free money on the Budget page: 1 a line that does the sum under the slip's
 * bar, 2 the slip ends like a receipt with the sum in rows, 3 the slip's bar shows where the budget went and what's free.
 * The slim bar at the top says "… free" next to "left" in all three. 'final' is the owner's pick (2026-12-13): variant 3,
 * its striped part called "Spent beyond the plan", and the slip without "X days to go".
 */
export type Variant = 1 | 2 | 3 | 'final';

export const VariantContext = createContext<Variant>(1);

export function useVariant(): Variant {
  return useContext(VariantContext);
}

/** The month's free money (I-051), in the month's currency. */
export interface Free {
  budget: number;
  /** What the groups take: a group's own budget, else its categories' (as `MonthLines.planned`). */
  planned: number;
  jars: number;
  /** What a planned line (a group with its own budget, else a category with one) spent above its budget. */
  overLines: number;
  /** Spent in categories with no budget of their own outside a group with its own budget. */
  outside: number;
  /** overLines + outside. */
  pastPlan: number;
  /** budget − planned − jars − pastPlan; below zero the month went over the budget. */
  free: number;
}

/**
 * Each planned line counts as the larger of its budget and its spending (owner, 2026-12-12). A group with its own budget
 * is one line: its categories, with a budget or without, spend inside it, so Eating out over its 2 000 within Daily
 * living's 22 000 takes nothing more of the month. A group without its own budget is its categories: one with a budget
 * is a line, one without spends outside the plan.
 */
export function freeOf(lines: MonthLines): Free | null {
  const budget = lines.total.budget;
  if (budget == null) return null;
  let overLines = 0;
  let outside = 0;
  for (const group of lines.groups) {
    if (group.own != null) {
      overLines += Math.max(0, group.spent - inMonthOf(group));
      continue;
    }
    for (const category of group.categories) {
      if (category.budget == null) outside += category.spent;
      else overLines += Math.max(0, category.spent - inMonthOf(category));
    }
  }
  const pastPlan = overLines + outside;
  return {
    budget,
    planned: lines.planned,
    jars: lines.jarsPlanned,
    overLines,
    outside,
    pastPlan,
    free: budget - lines.planned - lines.jarsPlanned - pastPlan,
  };
}
