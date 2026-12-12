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
import { shareText } from '../../features/transactions/calendar';
import tx from '../../features/transactions/TransactionsPage.module.css';
import { inMonthOf, moneyIn, type MonthLines } from '../../features/budget/budget';
import classes from '../../features/budget/MonthColumn.module.css';
import { BlockHead, ExpandButton, Handle, Resizer, SeeAll } from './Expand';
import { roomOf } from './roomOf';
import expand from './Expand.module.css';
import { useHidesRows } from './useHidesRows';
import { useVariant } from './variant';

/** Darkest for the biggest group, lighter for each next: shades of the text colour, no new colours. */
const shade = (index: number) => `${String(Math.max(24, 92 - index * 30))}%`;

type BlockId = 'plan' | 'outside';

/**
 * The desktop column's two lists (I-047): in variant 1 which one has the column; in the final prototype each list's
 * height once a bar has moved (`heights`, empty while they're half each).
 */
interface Halves {
  open: BlockId | null;
  setOpen: (open: BlockId | null) => void;
  heights: Partial<Record<BlockId, number>>;
  resize: (id: BlockId, height: number | null) => void;
}

/** Only inside the desktop's column: on the phone the lists are in the page's scroll and have no expander. */
const HalvesContext = createContext<Halves | null>(null);

/**
 * One list in the desktop column with its variant's control: 1 the corner arrows (it takes the column, the other folds
 * to its title), 2 "See all 13" opening a sheet, 3 nothing in the title (the line between the two lists). Off the
 * desktop column it is the list as it was.
 */
function Block({
  id,
  name,
  titleId,
  title,
  count,
  before,
  scrollClass,
  list,
  sheetList,
}: {
  id: BlockId;
  name: string;
  titleId: string;
  title: ReactNode;
  count: number;
  before: ReactNode;
  scrollClass: string;
  list: ReactNode;
  sheetList: (close: () => void) => ReactNode;
}) {
  const variant = useVariant();
  const halves = useContext(HalvesContext);
  const [viewportRef, hides] = useHidesRows();
  const section = useRef<HTMLElement>(null);
  const open = halves?.open ?? null;
  const height = variant === 'final' ? (halves?.heights[id] ?? null) : null;
  // Variant 1: the other list has the column, this one is its title only
  if (halves && variant === 1 && open != null && open !== id)
    return (
      <section className={cx(classes.panel, classes.scrolling)} aria-labelledby={titleId}>
        <BlockHead title={title}>
          <ExpandButton
            open={false}
            name={name}
            onClick={() => {
              halves.setOpen(id);
            }}
          />
        </BlockHead>
      </section>
    );
  const control = !halves ? null : variant === 1 ? (
    open === id || hides ? (
      <ExpandButton
        open={open === id}
        name={name}
        onClick={() => {
          halves.setOpen(open === id ? null : id);
        }}
      />
    ) : null
  ) : variant === 2 && hides ? (
    <SeeAll count={count} title={name}>
      {sheetList}
    </SeeAll>
  ) : null;
  return (
    <section
      ref={section}
      className={cx(classes.panel, classes.scrolling, variant === 'final' && expand.sized)}
      style={height == null ? undefined : { height }}
      aria-labelledby={titleId}
    >
      <BlockHead title={title}>{control}</BlockHead>
      {before}
      <FadingScrollArea className={scrollClass} viewportRef={viewportRef}>
        {list}
      </FadingScrollArea>
      {halves && variant === 'final' && (hides || height != null) && (
        <Resizer
          name={name}
          height={height}
          measure={() => roomOf(section.current)}
          onResize={(next) => {
            halves.resize(id, next);
          }}
        />
      )}
    </section>
  );
}

/**
 * How the month's total is planned (F-033; I-046's name), with I-052's expander on the desktop: one bar split by what was
 * planned, the part in no group an outline, and a legend with each part's amount and share; a row brings its group into
 * view.
 */
export function PlanSplit({ lines }: { lines: MonthLines }) {
  const { t } = useTranslation();
  const titleId = useId();
  const money = moneyIn(lines.currency);
  const total = lines.total.budget;
  if (total == null || total <= 0) return null;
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
  const whole = Math.max(total, total - (lines.unplanned ?? 0));
  const width = (amount: number) => `${String((amount / whole) * 100)}%`;
  const name = t('budget.split.title', { total: money(total) });
  const title = (
    <h2 id={titleId} className={classes.title}>
      {name}
    </h2>
  );
  if (parts.length === 0)
    return (
      <section className={classes.panel} aria-labelledby={titleId}>
        {title}
        <p className={classes.lead}>{t('budget.split.none')}</p>
      </section>
    );
  const rows = (onRow?: () => void) => (
    <div className={cx(classes.list, classes.scrolled)}>
      {parts.map((part, index) => (
        <UnstyledButton
          key={part.key}
          className={cx(classes.row, classes.legendRow)}
          onClick={() => {
            onRow?.();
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
  );
  return (
    <Block
      id="plan"
      name={name}
      titleId={titleId}
      title={title}
      count={parts.length + (free > 0 ? 1 : 0)}
      before={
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
      }
      scrollClass={cx(classes.scroll, classes.planScroll)}
      list={rows()}
      sheetList={(close) => rows(close)}
    />
  );
}

/**
 * Spent outside the plan (F-033; I-046 in the family's month), with I-052's expander on the desktop: this month's
 * spending in categories without a budget, biggest first; a row opens New budget with its category picked.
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
  const name = t('budget.outside.title');
  const bars = (onRow?: () => void) => (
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
              onRow?.();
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
  );
  return (
    <Block
      id="outside"
      name={name}
      titleId={titleId}
      title={
        <h2 id={titleId} className={classes.title}>
          {name}
        </h2>
      }
      count={rows.length}
      before={<p className={classes.lead}>{t('budget.outside.lead', { amount: money(sum) })}</p>}
      scrollClass={cx(classes.scroll)}
      list={bars()}
      sheetList={(close) => bars(close)}
    />
  );
}

/** The scroll area's viewport in a block, to measure what its list needs. */
function viewportOf(block: Element | undefined): HTMLElement | null {
  return block?.querySelector<HTMLElement>('.mantine-ScrollArea-viewport') ?? null;
}

/** A block's height with all its rows showing. */
function naturalOf(block: Element | undefined): number {
  const viewport = viewportOf(block);
  if (!block || !viewport) return 0;
  return block.getBoundingClientRect().height - viewport.clientHeight + viewport.scrollHeight;
}

/**
 * The desktop's two lists under the month (I-047) with I-052's variants: 1 and 2 as I-047 (half each, the rest to the
 * longer one; variant 1's open list takes the column as the other is its title only), 3 a line between them to drag.
 */
export function MonthHalves({
  plan,
  outside,
  onSized,
}: {
  plan: ReactNode;
  outside: ReactNode | null;
  /** Final prototype: a bar has moved (the column may then be longer than the window and move with the page). */
  onSized?: (sized: boolean) => void;
}) {
  const variant = useVariant();
  const [open, setOpen] = useState<BlockId | null>(null);
  const [heights, setHeights] = useState<Partial<Record<BlockId, number>>>({});
  /** The heights they had, half each, when a bar first moved: what Home or a second click puts a list back to. */
  const before = useRef<Partial<Record<BlockId, number>>>({});
  const sized = Object.keys(heights).length > 0;
  const [top, setTop] = useState<number | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const line = variant === 3 && outside != null;
  return (
    <HalvesContext.Provider
      value={{
        open,
        setOpen,
        heights,
        resize: (id, height) => {
          let base = heights;
          if (!sized) {
            // Both keep the height they have now; only the one dragged changes
            const [first, second] = Array.from(grid.current?.children ?? []);
            before.current = {
              plan: first?.getBoundingClientRect().height,
              outside: second?.getBoundingClientRect().height,
            };
            base = before.current;
          }
          const next = { ...base, [id]: height ?? before.current[id] };
          const asBefore = (Object.keys(next) as BlockId[]).every(
            (key) => Math.abs((next[key] ?? 0) - (before.current[key] ?? 0)) < 1,
          );
          setHeights(asBefore ? {} : next);
          onSized?.(!asBefore);
        },
      }}
    >
      <div
        ref={grid}
        className={cx(classes.halves, sized && expand.halvesSized)}
        style={
          line
            ? {
                gap: 0,
                gridTemplateRows: top == null ? undefined : `${String(top)}px 24px minmax(0, 1fr)`,
              }
            : undefined
        }
      >
        {plan}
        {line && (
          <Handle
            label="Share the room between the two lists"
            top={top}
            measure={() => {
              const [above, , below] = Array.from(grid.current?.children ?? []);
              if (!above || !below) return null;
              const aboveHeight = above.getBoundingClientRect().height;
              const belowHeight = below.getBoundingClientRect().height;
              const total = aboveHeight + belowHeight;
              return {
                above: aboveHeight,
                below: belowHeight,
                mostAbove: naturalOf(above),
                leastAbove: total - naturalOf(below),
              };
            }}
            onMove={setTop}
          />
        )}
        {outside}
      </div>
    </HalvesContext.Provider>
  );
}
