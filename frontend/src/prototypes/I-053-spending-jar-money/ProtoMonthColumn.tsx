import { UnstyledButton } from '@mantine/core';
import {
  createContext,
  useContext,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { cx } from '../../shared/ui/cx';
import { FadingScrollArea } from '../../shared/ui/FadingScrollArea';
import { GrabBar } from '../../shared/ui/GrabBar';
import grab from '../../shared/ui/GrabBar.module.css';
import { useHidesRows } from '../../shared/ui/useHidesRows';
import { shareText } from '../../features/transactions/calendar';
import tx from '../../features/transactions/TransactionsPage.module.css';
import { inMonthOf, moneyIn, type MonthLines } from '../../features/budget/budget';
import classes from '../../features/budget/MonthColumn.module.css';

/** Darkest for the biggest group, lighter for each next: shades of the text colour, no new colours. */
const shade = (index: number) => `${String(Math.max(24, 92 - index * 30))}%`;

/** The desktop column's two lists (I-047). */
type Half = 'plan' | 'outside';

/** Their heights once a grab bar has moved (I-052), empty while they share the room half each. */
interface Halves {
  heights: Partial<Record<Half, number>>;
  resize: (half: Half, height: number | null) => void;
}

/** Only inside the desktop's column (`MonthHalves`): on the phone and tablet the lists are in the page, with no bar. */
const HalvesContext = createContext<Halves | null>(null);

/**
 * One of the two lists in the desktop column (I-047), on the phone and tablet the same list in the page: its title and
 * what's over the list (`head`), the list scrolling in its room, and in the desktop's column (I-052) the grab bar under
 * it while it hides rows or once it has been moved.
 */
function HalfList({
  half,
  name,
  titleId,
  head,
  scrollClassName,
  children,
}: {
  half: Half;
  /** The title, for the grab bar's name. */
  name: string;
  titleId: string;
  head: ReactNode;
  scrollClassName?: string;
  children: ReactNode;
}) {
  const halves = useContext(HalvesContext);
  const block = useRef<HTMLElement>(null);
  const [viewportRef, hides] = useHidesRows();
  // Once moved it stays, also put back before its rows are measured again (it would lose the keyboard's focus)
  const [moved, setMoved] = useState(false);
  const height = halves?.heights[half] ?? null;
  return (
    <section
      ref={block}
      className={cx(classes.panel, classes.scrolling, grab.host)}
      style={height == null ? undefined : { height }}
      data-half={half}
      aria-labelledby={titleId}
    >
      {head}
      <FadingScrollArea className={scrollClassName} viewportRef={viewportRef}>
        {children}
      </FadingScrollArea>
      {halves && (hides || moved) && (
        <GrabBar
          name={name}
          block={block}
          height={height}
          onResize={(next) => {
            setMoved(true);
            halves.resize(half, next);
          }}
        />
      )}
    </section>
  );
}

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
  const name = t('budget.split.title', { total: money(total) });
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
      {name}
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
    <HalfList
      half="plan"
      name={name}
      titleId={titleId}
      scrollClassName={cx(classes.scroll, classes.planScroll)}
      head={
        <>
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
        </>
      }
    >
      {/* On the desktop the legend scrolls under its title and bar, in its half of the column (I-047) */}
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
    </HalfList>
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
  after,
}: {
  lines: MonthLines;
  onNew: (groupId: string, categoryId: string) => void;
  /** I-053 prototype: what ends the list (the expenses not counted), in its scroll. */
  after?: ReactNode;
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
  if (rows.length === 0 && !after) return null;
  const sum = rows.reduce((total, row) => total + row.spent, 0);
  const max = rows[0]?.spent ?? 0;
  return (
    <HalfList
      half="outside"
      name={t('budget.outside.title')}
      titleId={titleId}
      scrollClassName={classes.scroll}
      head={
        <>
          <h2 id={titleId} className={classes.title}>
            {t('budget.outside.title')}
          </h2>
          <p className={classes.lead}>{t('budget.outside.lead', { amount: money(sum) })}</p>
        </>
      }
    >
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
      {after && <div className={classes.scrolled}>{after}</div>}
    </HalfList>
  );
}

/**
 * The desktop's two lists under the month (I-047, owner 2026-12-12): *How the … is planned* and *Spent outside the plan*
 * each get half of the column's room and scroll in it; one that needs less than half gives the rest to the other. A
 * grid's rows grow evenly from nothing, each stopping at its content (CSS's track sizing), so nothing is measured.
 *
 * Since I-052 (owner 2026-12-13) each has a grab bar under it while it hides rows. Once one moves, both keep the heights
 * they had and only the one moved changes; what's under it moves with it. Put back to the heights they had, they share
 * the room again. `onGrown` says whether one has moved: the column then isn't fitted to the window (`FitColumn`'s
 * `grown`). Not remembered: the page keys it by the month it shows.
 */
export function MonthHalves({
  onGrown,
  children,
}: {
  onGrown: (grown: boolean) => void;
  children: ReactNode;
}) {
  const grid = useRef<HTMLDivElement>(null);
  const [heights, setHeights] = useState<Partial<Record<Half, number>>>({});
  /** The heights they had when a bar first moved: what Home or a second click puts a list back to. */
  const before = useRef<Partial<Record<Half, number>>>({});
  const grown = Object.keys(heights).length > 0;
  const resize = (half: Half, height: number | null) => {
    if (!grown) {
      const heightOf = (name: Half) =>
        grid.current?.querySelector(`[data-half="${name}"]`)?.getBoundingClientRect().height;
      before.current = {};
      for (const name of ['plan', 'outside'] as const) {
        const value = heightOf(name);
        if (value != null) before.current[name] = value;
      }
    }
    const next = { ...(grown ? heights : before.current), [half]: height ?? before.current[half] };
    const asBefore = (Object.keys(next) as Half[]).every(
      (name) => Math.abs((next[name] ?? 0) - (before.current[name] ?? 0)) < 1,
    );
    setHeights(asBefore ? {} : next);
    onGrown(!asBefore);
  };
  return (
    <HalvesContext.Provider value={{ heights, resize }}>
      <div ref={grid} className={classes.halves} data-grown={grown || undefined}>
        {children}
      </div>
    </HalvesContext.Provider>
  );
}
