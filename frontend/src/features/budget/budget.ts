import dayjs from 'dayjs';
import { formatMoney } from '../../shared/format/money';
import { today } from '../transactions/days';
import type { BudgetCategory, BudgetJar, BudgetTarget, MonthBudgetData } from './budgetApi';

/**
 * F-033's numbers as the Budget page, the quick-add form and the Transactions page show them, worked out from the
 * month the API sends. Amounts in the report currency; "left" is budget − spent, negative when over (the month's also
 * less its jar money, I-043).
 */

/** A month's plan on its three levels, each optional; ids to amounts. */
export interface Plan {
  /** In the month's currency: a total kept in another one (I-042) at today's rate. */
  total: number | null;
  /** In the month's currency: a group's budget kept in another one (I-042) at today's rate. */
  groups: Record<string, number>;
  /** In the month's currency: a budget kept in another one (I-041) at today's rate. */
  categories: Record<string, number>;
  /**
   * What the month plans to set aside into jars (F-034): within the total, not spending. In the month's currency, a jar
   * in another one converted at today's rate (I-039).
   */
  jars: Record<string, number>;
}

export interface Line {
  id: string;
  name: string;
  /** What it is measured against; none without a budget. */
  budget: number | null;
  spent: number;
  /** budget − spent; negative when over; none without a budget. */
  left: number | null;
  /**
   * The currency of a category's (I-041) or a group's own (I-042) budget kept in another one than the month's: its
   * budget, spent and left are in it. None: the month's.
   */
  currency?: string | null;
  /** That budget in the month's currency at today's NBU rate; none without one (or a rate). */
  inMonth?: number | null;
}

/**
 * The month's total kept in another currency than the month's (I-042: a salary in dollars), as the slip shows it: the
 * total, what was spent against it (each expense at the NBU rate of its day) and what's left, in that currency.
 */
export interface KeptTotal {
  currency: string;
  budget: number;
  spent: number;
  left: number;
}

/**
 * The month's total in the month's currency (the box, the quick-add line and the saved money count in it, I-042): a
 * total kept in another one at today's rate, `kept` saying it as it was planned. Its `left` is budget − spent −
 * `intoJars` (I-043), and so is the kept total's.
 */
export interface TotalLine extends Line {
  kept: KeptTotal | null;
  /**
   * The month's jar money (I-043), in the month's currency: put into jars by hand this month and its saved money put
   * into them. It comes out of what's left of the month, as spending does, but isn't spending.
   */
  intoJars: number;
}

export interface GroupLine extends Line {
  /** Its own budget, in `currency` when it has one (I-042); none when it shows its categories' sum. */
  own: number | null;
  /** The sum of its categories' budgets. */
  inside: number;
  /** Spent in its categories without a budget, apart from `spent` (a group without its own budget, I-037). */
  unbudgeted: number;
  categories: Line[];
}

export interface MonthLines {
  month: string;
  currency: string;
  total: TotalLine;
  groups: GroupLine[];
  /** What the groups take of the total, in the month's currency. */
  planned: number;
  /** What the month plans for jars (F-034): a part of the total beside the groups (Q-015), not spending. */
  jarsPlanned: number;
  /** total − planned − jarsPlanned; none without a total. */
  unplanned: number | null;
  /** Nothing planned on any level. */
  isEmpty: boolean;
  /**
   * F-039: what the month put into the Taxes jar, in the month's currency: planned and done in the tax category's row,
   * though not spent (it's in `total.intoJars`).
   */
  taxReserve: number;
}

/** This month, `2026-11`. */
export const thisMonth = () => today().slice(0, 7);

export const shiftMonth = (month: string, by: number) =>
  dayjs(`${month}-01`).add(by, 'month').format('YYYY-MM');

/** `November`, or `Nov`. */
export const monthName = (month: string, style: 'long' | 'short' = 'long') =>
  dayjs(`${month}-01`).format(style === 'long' ? 'MMMM' : 'MMM');

const line = (id: string, name: string, budget: number | null, spent: number): Line => ({
  id,
  name,
  budget,
  spent,
  left: budget == null ? null : budget - spent,
});

/**
 * Units of the month's currency for one unit of `currency` at today's NBU rate (I-039): 1 for the month's own, none
 * without a rate.
 */
export const rateOf = (
  data: Pick<MonthBudgetData, 'currency' | 'jarRates'> &
    Partial<Pick<MonthBudgetData, 'lineRates'>>,
  currency: string,
) =>
  currency === data.currency ? 1 : (data.jarRates[currency] ?? data.lineRates?.[currency] ?? null);

/**
 * A budget kept in `currency` (a category's, I-041, a group's or the total, I-042; none: the month's) in the month's,
 * as the rules count it; one in a currency without a rate today counts as nothing, as the API counts it.
 */
const keptInMonth = (data: MonthBudgetData, currency: string | null, value: number) =>
  currency && currency !== data.currency ? value * (rateOf(data, currency) ?? 0) : value;

const categoryInMonth = (data: MonthBudgetData, category: BudgetCategory, value: number) =>
  keptInMonth(data, category.currency, value);

/** The month's total in the month's currency (I-042); none without one. */
export const totalInMonth = (data: MonthBudgetData) =>
  data.total == null ? null : keptInMonth(data, data.totalCurrency, data.total);

/** A line's budget in the month's currency: one kept in another (I-041, I-042) at today's rate; 0 without one. */
export const inMonthOf = (line: Line) => (line.currency ? (line.inMonth ?? 0) : (line.budget ?? 0));

/**
 * A jar's amount (in its currency) in the month's, as the total's rule counts it (I-039); a jar whose currency has no
 * rate today counts as nothing, as the API counts it.
 */
export const inMonthCurrency = (
  data: Pick<MonthBudgetData, 'currency' | 'jarRates'>,
  jar: Pick<BudgetJar, 'currency'>,
  value: number,
) => value * (rateOf(data, jar.currency) ?? 0);

/** The plan of the month the API sent. */
export function planOf(data: MonthBudgetData): Plan {
  const groups: Record<string, number> = {};
  const categories: Record<string, number> = {};
  for (const group of data.groups) {
    if (group.budget != null) groups[group.id] = keptInMonth(data, group.currency, group.budget);
    for (const category of group.categories)
      if (category.budget != null)
        categories[category.id] = categoryInMonth(data, category, category.budget);
  }
  const jars = Object.fromEntries(
    data.jars.map((jar) => [jar.id, inMonthCurrency(data, jar, jar.planned)]),
  );
  return { total: totalInMonth(data), groups, categories, jars };
}

/** A line kept in another currency: in it, with what it comes to in the month's at today's rate (I-041, I-042). */
const foreignLine = (data: MonthBudgetData, base: Line, currency: string | null): Line =>
  currency && currency !== data.currency
    ? {
        ...base,
        currency,
        inMonth:
          base.budget == null || rateOf(data, currency) == null
            ? null
            : keptInMonth(data, currency, base.budget),
      }
    : base;

/** Every level with its budget, spent and left; a group without its own budget counts with its categories' sum. */
export function linesOf(data: MonthBudgetData): MonthLines {
  // F-039: what the month puts into the Taxes jar is planned and done in the tax category's row and its group
  const reserve = data.tax && data.tax.intoReserve > 0 ? data.tax : null;
  const reserveRate = rateOf(data, 'UAH');
  const groups = data.groups.map((group): GroupLine => {
    const taxed = (c: { id: string }) => reserve?.categoryId === c.id;
    const withReserve = <
      C extends { id: string; budget: number | null; spent: number; currency: string | null },
    >(
      c: C,
    ): C => {
      if (!reserve || !taxed(c)) return c;
      // In the category's currency: hryvnias, or the month's at today's rate
      const into =
        (c.currency ?? data.currency) === 'UAH'
          ? reserve.intoReserve
          : reserve.intoReserve * (reserveRate ?? 0);
      return { ...c, budget: (c.budget ?? 0) + into, spent: c.spent + into };
    };
    const own = group.categories.map(withReserve);
    const categories = own.map((c): Line =>
      foreignLine(data, line(c.id, c.name, c.budget, c.spent), c.currency),
    );
    const inside = own.reduce(
      (sum, c) => sum + (c.budget == null ? 0 : categoryInMonth(data, c, c.budget)),
      0,
    );
    const budget = group.budget ?? (inside > 0 ? inside : null);
    const into =
      reserve && group.categories.some(taxed) ? reserve.intoReserve * (reserveRate ?? 0) : 0;
    return {
      ...foreignLine(data, line(group.id, group.name, budget, group.spent + into), group.currency),
      own: group.budget,
      inside,
      unbudgeted: group.unbudgeted,
      categories,
    };
  });
  const planned = groups.reduce((sum, g) => sum + inMonthOf(g), 0);
  const jarsPlanned = data.jars.reduce(
    (sum, jar) => sum + inMonthCurrency(data, jar, jar.planned),
    0,
  );
  const total = totalInMonth(data);
  // I-043: the month's jar money comes out of what's left of it; in a kept total's currency at today's rate
  // F-039: and so does the money set aside for taxes
  const intoJars = data.saved.intoJars + data.saved.toTaxes;
  const keptRate = data.totalCurrency ? rateOf(data, data.totalCurrency) : null;
  const kept =
    data.total != null && data.totalCurrency && data.totalCurrency !== data.currency
      ? {
          currency: data.totalCurrency,
          budget: data.total,
          spent: data.totalSpent ?? 0,
          left: data.total - (data.totalSpent ?? 0) - (keptRate ? intoJars / keptRate : 0),
        }
      : null;
  const totalLine = line('total', '', total, data.spent);
  return {
    month: data.month,
    currency: data.currency,
    total: {
      ...totalLine,
      left: totalLine.left == null ? null : totalLine.left - intoJars,
      kept,
      intoJars,
    },
    groups,
    planned,
    jarsPlanned,
    unplanned: total == null ? null : total - planned - jarsPlanned,
    isEmpty: data.total == null && planned === 0,
    taxReserve: reserve ? reserve.intoReserve * (reserveRate ?? 0) : 0,
  };
}

/** The month's free money (I-051), in the month's currency. */
export interface Free {
  budget: number;
  /** What the groups take: a group's own budget, else its categories' (as `MonthLines.planned`). */
  planned: number;
  /** What the month plans for jars. */
  jars: number;
  /** What the planned lines (a group with its own budget, else a category with one) spent above their budgets. */
  overLines: number;
  /** Spent in categories no budget covers: without a budget of their own, in a group without one. */
  outside: number;
  /** Spent beyond the plan: `overLines` + `outside`. */
  beyond: number;
  /** Spent within the budgets: each planned line up to its budget. */
  spentIn: number;
  /** Planned and not spent yet: the rest of the budgets, and the jars planned. */
  notYet: number;
  /** budget − planned − jars − beyond; below zero the month went over its budget by as much. */
  free: number;
}

/**
 * The month's free money (I-051, owner 2026-12-12): its budget less what's planned (groups and jars) and what was spent
 * beyond the plan; none for a month without a budget. Each planned line counts as the larger of its budget and its
 * spending. A group with its own budget is one line: its categories, with a budget or without, spend inside it, so a
 * category over its budget within its group's takes nothing more of the month. A group without its own budget is its
 * categories: one with a budget is a line, one without spends beyond the plan.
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
  const beyond = overLines + outside;
  // The Taxes jar's part counts as done in its row (F-039), as if spent in the plan
  const spentIn = Math.max(0, lines.total.spent + lines.taxReserve - beyond);
  return {
    budget,
    planned: lines.planned,
    jars: lines.jarsPlanned,
    overLines,
    outside,
    beyond,
    spentIn,
    notYet: Math.max(0, lines.planned + lines.jarsPlanned - spentIn),
    free: budget - lines.planned - lines.jarsPlanned - beyond,
  };
}

/** A level holding more than it may: a group (`groupId`) or the total; `inside` what it holds, `budget` its own. */
export interface Overflow {
  groupId: string | null;
  name: string;
  inside: number;
  budget: number;
  /** For the total: the part of `inside` planned for jars (F-034). */
  jars?: number;
}

/**
 * Each level fits within the one above it (F-033): a group's own budget holds its categories' budgets, and the groups
 * (one without its own counting with its categories' sum) and the jars (F-034) hold within the total.
 */
export function overflowsOf(plan: Plan, data: MonthBudgetData): Overflow[] {
  const overflows: Overflow[] = [];
  let planned = 0;
  for (const group of data.groups) {
    const inside = group.categories.reduce((sum, c) => sum + (plan.categories[c.id] ?? 0), 0);
    const own = plan.groups[group.id];
    if (own != null && inside > own)
      overflows.push({ groupId: group.id, name: group.name, inside, budget: own });
    planned += own ?? inside;
  }
  const jars = Object.values(plan.jars).reduce((sum, amount) => sum + amount, 0);
  planned += jars;
  if (plan.total != null && planned > plan.total)
    overflows.push({ groupId: null, name: '', inside: planned, budget: plan.total, jars });
  return overflows;
}

/** What a change makes worse than it was: the API refuses only that, so a plan already over can be put right. */
export function newOverflows(before: Plan, after: Plan, data: MonthBudgetData): Overflow[] {
  const earlier = overflowsOf(before, data);
  return overflowsOf(after, data).filter((overflow) => {
    const old = earlier.find((o) => o.groupId === overflow.groupId);
    return !old || overflow.inside - overflow.budget > old.inside - old.budget;
  });
}

/** The plan with one budget changed; none removes it. */
export function withBudget(plan: Plan, target: BudgetTarget, value: number | null): Plan {
  if (target.kind === 'total') return { ...plan, total: value };
  const key = target.kind === 'group' ? 'groups' : target.kind === 'jar' ? 'jars' : 'categories';
  const others = Object.entries(plan[key]).filter(([id]) => id !== target.id);
  return {
    ...plan,
    [key]: Object.fromEntries(value == null ? others : [...others, [target.id, value]]),
  };
}

/** What the quick-add form shows for a category: its own budget, else its group's own, else the month's (Q-015). */
export interface LeftFor {
  of: 'category' | 'group' | 'total';
  name: string;
  budget: number;
  left: number;
  /** A category's (I-041) or a group's (I-042) budget in another currency than the month's; none: the month's. */
  currency?: string | null;
}

/** Nothing in a month not planned, or for a category in no level with a budget. */
export function leftFor(lines: MonthLines | undefined, categoryId: string): LeftFor | null {
  if (!lines || lines.isEmpty) return null;
  // Only expense categories are in the budget: an income one shows nothing
  const group = lines.groups.find((g) => g.categories.some((c) => c.id === categoryId));
  if (!group) return null;
  const category = group.categories.find((c) => c.id === categoryId);
  if (category?.budget != null && category.left != null)
    return {
      of: 'category',
      name: category.name,
      budget: category.budget,
      left: category.left,
      ...(category.currency ? { currency: category.currency } : {}),
    };
  if (group.own != null && group.left != null)
    return {
      of: 'group',
      name: group.name,
      budget: group.own,
      left: group.left,
      ...(group.currency ? { currency: group.currency } : {}),
    };
  if (lines.total.budget != null && lines.total.left != null)
    return { of: 'total', name: '', budget: lines.total.budget, left: lines.total.left };
  return null;
}

/** The share of a budget left: below 0 when over; a budget of 0 counts as all spent, or as over when spent in. */
const shareLeft = (row: { budget: number; left: number }) =>
  row.budget > 0 ? row.left / row.budget : row.left < 0 ? -Infinity : 0;

/**
 * Every planned budget below the month's (I-038): the categories with one and the groups with their own, closest to
 * running out first by the share left, so the most over comes first and the overspent before those with 0 left.
 */
export function tightest(lines: MonthLines): Line[] {
  return lines.groups
    .flatMap((g): Line[] => [...(g.own != null ? [g] : []), ...g.categories])
    .filter((c): c is Line & { budget: number; left: number } => c.budget != null && c.left != null)
    .sort((a, b) => shareLeft(a) - shareLeft(b));
}

/** A typed budget: digits with spaces; empty is no budget. */
export function parseBudget(text: string): number | null {
  const digits = text.replace(/\D/g, '');
  return digits ? Number(digits) : null;
}

/** A budget as its field shows it: `13 000`. */
export const budgetText = (value: number | null | undefined) =>
  value == null ? '' : String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** An amount in the month's report currency, as the app shows them (`13 000 ₴`). */
export const moneyIn = (currency: string) => (value: number) => formatMoney(value, currency);
