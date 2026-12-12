import { UnstyledButton } from '@mantine/core';
import { useId, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cx } from '../../shared/ui/cx';
import { FadingScrollArea } from '../../shared/ui/FadingScrollArea';
import { shareText } from '../transactions/calendar';
import tx from '../transactions/TransactionsPage.module.css';
import { inMonthOf, moneyIn, type MonthLines } from './budget';
import classes from './MonthColumn.module.css';

/** Darkest for the biggest group, lighter for each next: shades of the text colour, no new colours. */
const shade = (index: number) => `${String(Math.max(24, 92 - index * 30))}%`;

/**
 * How the month's total is planned (F-033, owner's review of PR #115; called so since I-046, was *Where the … goes*):
 * one bar split by what was planned (a group's own budget, else its categories' budgets, I-046), the part in no group an outline, and a legend with each group's amount and
 * share; a row brings its group into view. The month's plan for jars is a part of its own beside the groups, sorted with
 * them (F-034, owner 2026-11-27); its row brings the Jars card into view. Nothing without a total; with nothing
 * planned in groups or jars, a line saying so (I-046).
 */
export function PlanSplit({ lines }: { lines: MonthLines }) {
  const { t } = useTranslation();
  const titleId = useId();
  const money = moneyIn(lines.currency);
  const total = lines.total.budget;
  if (total == null || total <= 0) return null;
  // What was planned (owner's review of PR #139, I-046): a group with its own budget as the group, one without as its
  // categories with a budget, each named with its group (every group has an "Other") and bringing its group into view
  const parts: { key: string; target: string; name: string; group?: string; amount: number }[] = [
    ...lines.groups.flatMap((g) =>
      g.own != null
        ? [{ key: g.id, target: `budget-group-${g.id}`, name: g.name, amount: inMonthOf(g) }]
        : g.categories
            .filter((c) => c.budget != null)
            .map((c) => ({
              key: c.id,
              target: `budget-group-${g.id}`,
              name: c.name,
              group: g.name,
              amount: inMonthOf(c),
            })),
    ),
    ...(lines.jarsPlanned > 0
      ? [
          {
            key: 'jars',
            target: 'budget-jars',
            name: t('jars.budget.title'),
            amount: lines.jarsPlanned,
          },
        ]
      : []),
  ]
    .filter((part) => part.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const free = Math.max(0, lines.unplanned ?? 0);
  const share = (amount: number) => Math.round((amount / total) * 100);
  // A plan bigger than the budget (I-050) fills the bar: its parts share it, their shares still of the budget
  const whole = Math.max(total, total - (lines.unplanned ?? 0));
  const width = (amount: number) => `${String((amount / whole) * 100)}%`;
  const title = (
    <h2 id={titleId} className={classes.title}>
      {t('budget.split.title', { total: money(total) })}
    </h2>
  );
  // Nothing planned in any group or jar: one line, not an empty outlined bar (owner's review of PR #139, I-046)
  if (parts.length === 0)
    return (
      <section className={classes.panel} aria-labelledby={titleId}>
        {title}
        <p className={classes.lead}>{t('budget.split.none')}</p>
      </section>
    );
  return (
    <section className={cx(classes.panel, classes.scrolling)} aria-labelledby={titleId}>
      {title}
      <div className={classes.split} aria-hidden data-testid="plan-split">
        {parts.map((part, index) => (
          <span
            key={part.key}
            style={{ '--part': width(part.amount), '--shade': shade(index) } as CSSProperties}
          />
        ))}
        {free > 0 && (
          <span className={classes.free} style={{ '--part': width(free) } as CSSProperties} />
        )}
      </div>
      {/* On the desktop the legend scrolls under its title and bar, in its half of the column (I-047) */}
      <FadingScrollArea className={cx(classes.scroll, classes.planScroll)}>
        <div className={cx(classes.list, classes.scrolled)}>
          {parts.map((part, index) => (
            <UnstyledButton
              key={part.key}
              className={cx(classes.row, classes.legendRow)}
              onClick={() => {
                document
                  .getElementById(part.target)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            >
              <span
                className={classes.swatch}
                style={{ '--shade': shade(index) } as CSSProperties}
                aria-hidden
              />
              {part.group == null ? (
                <span>{part.name}</span>
              ) : (
                <span className={classes.rowName}>
                  <span>{part.name}</span>
                  <span className={classes.dim}>{part.group}</span>
                </span>
              )}
              <span className={classes.num}>{money(part.amount)}</span>
              <span className={cx(classes.num, classes.dim, classes.share)}>
                {t('budget.split.share', { share: share(part.amount) })}
              </span>
            </UnstyledButton>
          ))}
          {free > 0 && (
            <div className={cx(classes.row, classes.legendRow)}>
              <span className={cx(classes.swatch, classes.free)} aria-hidden />
              <span className={classes.dim}>{t('budget.split.free')}</span>
              <span className={classes.num}>{money(free)}</span>
              <span className={cx(classes.num, classes.dim, classes.share)}>
                {t('budget.split.share', { share: share(free) })}
              </span>
            </div>
          )}
        </div>
      </FadingScrollArea>
    </section>
  );
}

/**
 * Spent outside the plan (F-033, owner's review of PR #115): this month's spending in categories without a budget,
 * biggest first, as Transactions' "Where it went" rows (the amount, its share of the month's spending and a bar). The
 * groups list only categories with a budget, so this is where the rest of the money shows; a row opens New budget with
 * its category picked. On the desktop its list scrolls in its half of the month's column (I-047). The family's month has
 * it too (I-046).
 */
export function OutsidePlan({
  lines,
  onNew,
}: {
  lines: MonthLines;
  onNew: (groupId: string, categoryId: string) => void;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const money = moneyIn(lines.currency);
  const rows = lines.groups
    .flatMap((group) =>
      group.categories
        .filter((c) => c.budget == null && c.spent > 0)
        .map((c) => ({ ...c, groupId: group.id })),
    )
    .sort((a, b) => b.spent - a.spent);
  if (rows.length === 0) return null;
  const sum = rows.reduce((total, row) => total + row.spent, 0);
  const max = rows[0]?.spent ?? 0;
  return (
    <section className={cx(classes.panel, classes.scrolling)} aria-labelledby={titleId}>
      <h2 id={titleId} className={classes.title}>
        {t('budget.outside.title')}
      </h2>
      <p className={classes.lead}>{t('budget.outside.lead', { amount: money(sum) })}</p>
      <FadingScrollArea className={classes.scroll}>
        <ul className={cx(tx.bars, classes.scrolled)}>
          {rows.map((row) => (
            <li key={row.id}>
              <UnstyledButton
                className={tx.bar}
                aria-haspopup="dialog"
                title={t('budget.outside.set')}
                style={{
                  '--width': `${(max > 0 ? Math.max(2, (row.spent / max) * 100) : 2).toFixed(1)}%`,
                }}
                onClick={() => {
                  onNew(row.groupId, row.id);
                }}
              >
                <span className={tx.barName}>{row.name}</span>
                <span className={tx.barAmount}>{money(row.spent)}</span>
                <span className={tx.barShare}>{shareText(row.spent, lines.total.spent)}</span>
                <span className={tx.track} aria-hidden="true">
                  <span />
                </span>
              </UnstyledButton>
            </li>
          ))}
        </ul>
      </FadingScrollArea>
    </section>
  );
}

/**
 * The desktop's two lists under the month (I-047, owner 2026-12-12): *How the … is planned* and *Spent outside the plan*
 * each get half of the column's room and scroll in it; one that needs less than half gives the rest to the other. A
 * grid's rows grow evenly from nothing, each stopping at its content (CSS's track sizing), so nothing is measured.
 */
export function MonthHalves({ children }: { children: ReactNode }) {
  return <div className={classes.halves}>{children}</div>;
}
