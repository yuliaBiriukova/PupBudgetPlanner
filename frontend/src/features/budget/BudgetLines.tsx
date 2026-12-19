import { VisuallyHidden } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { cx } from '../../shared/ui/cx';
import { useWhose } from '../family/whose';
import { leftFor, linesOf, moneyIn, thisMonth, tightest, type LeftFor } from './budget';
import { today } from '../transactions/days';
import { nbuRate } from '../transactions/exchange';
import { ratesQuery } from '../transactions/transactionsApi';
import { familyMonthQuery, monthBudgetQuery, type PlanScope } from './budgetApi';
import classes from './Budget.module.css';
import { Bar } from './parts';
import f from './FamilyBudget.module.css';
import r from './Reminder.module.css';

/** `1 095 ₴ left` or `607 ₴ over`; in another currency when given (a budget in dollars, I-041). */
function useLeftText(currency: string) {
  const { t } = useTranslation();
  return (left: number, inCurrency: string = currency) => {
    const money = moneyIn(inCurrency);
    return left < 0
      ? t('budget.amount.over', { amount: money(-left) })
      : t('budget.amount.left', { amount: money(left) });
  };
}

/**
 * The typed amount, in the account's `from` currency, in a budget's `to` (I-041: a hryvnia expense against rent in
 * dollars) at today's NBU rate; as it is when either is unknown or there is no rate.
 */
function useInCurrency() {
  const rates = useQuery(ratesQuery(today()));
  return (amount: number, from: string | undefined, to: string) => {
    if (!from || from === to || !rates.data) return amount;
    const rate = nbuRate(from, to, rates.data.rates);
    return rate == null ? amount : amount * rate;
  };
}

/**
 * Under the amount in the quick-add form (F-033): the picked category's left and, as the amount is typed, what it
 * leaves after this one, its bar showing both. A category without its own budget shows its group's, else the month's
 * (Q-015); nothing in a month not planned. Only while adding: a change to a saved expense is already counted. In a
 * family (F-036, Q-017 point 7), a Family category in the family's plan shows the family's left, "… for the family",
 * and under your own line when your plan has the category too: two lines, yours and the family's.
 */
export function AmountLeft({
  categoryId,
  amount,
  currency,
  date,
  adding,
  flush = false,
}: {
  categoryId: string | null;
  amount: number;
  /** The account's currency: the amount is converted for a budget in another one (I-041). */
  currency?: string;
  /** The form's day: its month's budget. */
  date: string;
  adding: boolean;
  /** I-053: under the *Don't count* box, at the form's own gap, without its extra space under the amount. */
  flush?: boolean;
}) {
  const { t } = useTranslation();
  const month = date.slice(0, 7);
  const { lens } = useWhose();
  const { data } = useQuery(monthBudgetQuery(month));
  const family = useQuery({ ...familyMonthQuery(month), enabled: lens });
  const inCurrency = useInCurrency();
  if (!categoryId) return null;
  const typed = adding ? Math.max(0, amount) : 0;
  /** What this one adds to a plan's line, in its currency. */
  const addsTo = (left: LeftFor, planCurrency: string) =>
    inCurrency(typed, currency, left.currency ?? planCurrency);
  const familyData = lens && family.data?.inFamily ? family.data.month : undefined;
  const theirs = familyData?.planned ? leftFor(linesOf(familyData), categoryId) : null;
  const own = data?.planned ? leftFor(linesOf(data), categoryId) : null;
  if (theirs && familyData) {
    // Only the category's own budget is "yours" beside the family's (the final prototype)
    const mine = own?.of === 'category' ? own : null;
    const familyName =
      theirs.of === 'total'
        ? t('budget.family.formFamilyMonth')
        : t('budget.family.formFamily', { name: theirs.name });
    return (
      <div
        className={cx(r.leftLine, flush && r.flush)}
        aria-live="polite"
        data-testid="amount-left"
      >
        {mine && data && (
          <LeftLine
            whose={t('budget.family.formYours', { name: mine.name })}
            left={mine}
            adds={addsTo(mine, data.currency)}
            currency={mine.currency ?? data.currency}
          />
        )}
        <LeftLine
          whose={familyName}
          left={theirs}
          adds={addsTo(theirs, familyData.currency)}
          currency={theirs.currency ?? familyData.currency}
        />
      </div>
    );
  }
  if (!own || !data) return null;
  const whose =
    own.of === 'category'
      ? own.name
      : own.of === 'group'
        ? t('budget.form.group', { name: own.name })
        : t('budget.form.total');
  return (
    <div className={cx(r.leftLine, flush && r.flush)} aria-live="polite" data-testid="amount-left">
      <LeftLine
        whose={whose}
        left={own}
        adds={addsTo(own, data.currency)}
        currency={own.currency ?? data.currency}
      />
    </div>
  );
}

/** One plan's left: "Groceries: 860 ₴ left, 360 ₴ after this", with its bar. */
function LeftLine({
  whose,
  left,
  adds,
  currency,
}: {
  whose: string;
  left: LeftFor;
  adds: number;
  currency: string;
}) {
  const leftText = useLeftText(currency);
  const after = left.left - adds;
  return (
    <span className={f.one}>
      <span>
        {adds > 0 ? (
          <Trans
            i18nKey="budget.form.lineAfter"
            values={{ whose, left: leftText(left.left), after: leftText(after) }}
            components={{
              b: <b data-over={left.left < 0 || undefined} />,
              after: <b data-over={after < 0 || undefined} />,
            }}
          />
        ) : (
          <Trans
            i18nKey="budget.form.line"
            values={{ whose, left: leftText(left.left) }}
            components={{ b: <b data-over={left.left < 0 || undefined} /> }}
          />
        )}
      </span>
      <AfterBar budget={left.budget} spent={left.budget - left.left} adding={adds} />
    </span>
  );
}

function AfterBar({ budget, spent, adding }: { budget: number; spent: number; adding: number }) {
  const share = (value: number) =>
    `${String(Math.max(0, Math.min(100, Math.round((value / budget) * 1000) / 10)))}%`;
  return (
    <span
      className={r.afterBar}
      data-over={spent + adding > budget || undefined}
      data-over-now={spent > budget || undefined}
      aria-hidden
    >
      <span style={{ width: share(spent) }} />
      {adding > 0 && <span className={r.afterAdd} style={{ width: share(adding) }} />}
    </span>
  );
}

/**
 * On the Transactions page (F-033): the month's left with its bar and the first planned budgets closest to running out,
 * groups with their own among them, then "+ X more" for the rest (I-038); it opens the Budget page. Over the calendar on
 * the desktop, under the slip on the phone. Only for a planned month.
 */
/** How many budgets the Transactions page's box lists before "+ X more" (I-038). */
const SUMMARY_ROWS = 3;

export function BudgetSummary({ month, scope = 'me' }: { month: string; scope?: PlanScope }) {
  const { t } = useTranslation();
  // With the lens on Family, the family's plan (F-036): the Budget page it opens follows the lens too
  const own = useQuery({ ...monthBudgetQuery(month), enabled: scope === 'me' });
  const family = useQuery({ ...familyMonthQuery(month), enabled: scope === 'family' });
  const data = scope === 'family' ? family.data?.month : own.data;
  const leftText = useLeftText(data?.currency ?? 'UAH');
  if (!data?.planned) return null;
  const lines = linesOf(data);
  if (lines.isEmpty) return null;
  const { total } = lines;
  const rows = tightest(lines);
  const more = rows.length - SUMMARY_ROWS;
  return (
    <Link
      to={`/budget${month === thisMonth() ? '' : `?month=${month}`}`}
      className={r.summary}
      data-testid="budget-summary"
    >
      <span className={r.summaryTop}>
        <span>{t('budget.summary.title')}</span>
        {total.left != null && (
          <span className={cx(classes.num, total.left < 0 ? classes.over : '')}>
            {leftText(total.left)}
          </span>
        )}
      </span>
      {/* The month's jar money takes its part of the bar (I-043) */}
      {total.budget != null && <Bar spent={total.spent + total.intoJars} budget={total.budget} />}
      {rows.slice(0, SUMMARY_ROWS).map((c) => (
        <span key={c.id} className={r.summaryRow} data-testid="budget-summary-row">
          <span>{c.name}</span>
          <span className={cx(classes.num, (c.left ?? 0) < 0 ? classes.over : classes.dim)}>
            {leftText(c.left ?? 0, c.currency ?? lines.currency)}
          </span>
        </span>
      ))}
      {more > 0 && (
        <span className={r.summaryMore} data-testid="budget-summary-more">
          <span aria-hidden>{t('budget.summary.more', { count: more })}</span>
          <VisuallyHidden>{t('budget.summary.moreHint', { count: more })}</VisuallyHidden>
        </span>
      )}
    </Link>
  );
}
