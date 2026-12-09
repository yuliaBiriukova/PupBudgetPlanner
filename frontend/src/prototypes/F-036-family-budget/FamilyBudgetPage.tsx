import { SegmentedControl, Skeleton, UnstyledButton } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconEye, IconPlus, IconUsers } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BudgetPage } from '../../features/budget/BudgetPage';
import classes from '../../features/budget/Budget.module.css';
import { EditBudgetDialog, NewBudgetDialog } from '../../features/budget/BudgetDialogs';
import { SlipWithBar } from '../../features/budget/BudgetSlip';
import { PlanSplit } from '../../features/budget/MonthColumn';
import { Bar } from '../../features/budget/parts';
import {
  linesOf,
  moneyIn,
  planOf,
  type GroupLine,
  type Line,
  type MonthLines,
} from '../../features/budget/budget';
import { monthBudgetQuery, type BudgetTarget } from '../../features/budget/budgetApi';
import { useBudgetMonth } from '../../features/budget/useBudgetMonth';
import w from '../../features/family/Whose.module.css';
import { FAMILY, ME, useWhose } from '../../features/family/whose';
import { FitColumn } from '../../shared/ui/FitColumn';
import { cx } from '../../shared/ui/cx';
import type { Split } from './familyBudgetData';
import p from './FamilyBudget.module.css';
import { familyMonthQuery, usePrototype } from './variant';

const WIDE_QUERY = '(min-width: 64em)';

type Open = BudgetTarget | { kind: 'new'; groupId: string };

/**
 * F-036's Budget page in three directions: (1) the app's Whose money lens switches it, (2) a switch of its own on the
 * page, (3) no switch: the family's month first, then the person's own categories as a second run.
 */
export function FamilyBudgetPage() {
  const { variant } = usePrototype();
  const { who } = useWhose();
  const [view, setView] = useState<'me' | 'family'>('family');

  if (variant === 1)
    return who === FAMILY ? (
      <>
        <FamilyBand />
        <FamilyPlan />
      </>
    ) : (
      <MyPlan />
    );
  if (variant === 2)
    return (
      <>
        <SegmentedControl
          className={p.switch}
          value={view}
          onChange={(value) => {
            setView(value === 'me' ? 'me' : 'family');
          }}
          data={[
            { value: 'me', label: 'Mine' },
            { value: 'family', label: 'The family’s' },
          ]}
          aria-label="Whose plan"
        />
        {view === 'family' ? <FamilyPlan /> : <MyPlan />}
      </>
    );
  return <FamilyPlan withOwn />;
}

/** Your own plan, the app's page as it is; its dialogs change your plan. */
function MyPlan() {
  const { edits } = usePrototype();
  useEffect(() => {
    edits.edit('me');
  }, [edits]);
  return <BudgetPage />;
}

/** Variant 1: the lens's band over the page, saying the plan is everyone's. */
function FamilyBand() {
  const { setWho } = useWhose();
  return (
    <p className={w.whoseLine}>
      <IconEye size={16} stroke={1.7} aria-hidden className={w.whoseIcon} />
      <span className={w.whoseText}>
        <strong>The family’s plan.</strong> Anyone in the family can change it. Some of Andriy’s
        money is private and isn’t counted.
      </span>
      <UnstyledButton
        className={w.backToMine}
        onClick={() => {
          setWho(ME);
        }}
      >
        Back to mine
      </UnstyledButton>
    </p>
  );
}

function FamilyPlan({ withOwn = false }: { withOwn?: boolean }) {
  const { variant, edits, splits } = usePrototype();
  const [month, setMonth] = useBudgetMonth();
  const family = useQuery(familyMonthQuery(month));
  const own = useQuery(monthBudgetQuery(month));
  const [open, setOpen] = useState<{ plan: 'family' | 'me'; what: Open } | null>(null);
  const wide = useMediaQuery(WIDE_QUERY, false, { getInitialValueInEffect: false });

  if (!family.data || !own.data)
    return (
      <div className={classes.page}>
        <SlipWithBar month={month} loading ratesMissing={false} onMonth={setMonth} />
        <div
          className={classes.groups}
          role="status"
          aria-busy="true"
          aria-label="Loading the budget"
        >
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={64} radius="md" />
          ))}
        </div>
      </div>
    );

  const lines = linesOf(family.data);
  const ownLines = linesOf(own.data);
  const openIn = (plan: 'family' | 'me') => (what: Open) => {
    edits.edit(plan);
    setOpen({ plan, what });
  };
  const data = open?.plan === 'me' ? own.data : family.data;
  const dataLines = open?.plan === 'me' ? ownLines : lines;
  const quiet = (g: GroupLine) => g.budget == null && g.spent === 0;
  const groups = [...lines.groups.filter((g) => !quiet(g)), ...lines.groups.filter(quiet)];

  const panels = (
    <>
      {variant === 1 && <WhoSpent lines={lines} splits={splits} />}
      {withOwn && <OwnSummary lines={ownLines} />}
      <PlanSplit lines={lines} />
    </>
  );

  return (
    <div className={classes.page}>
      <SlipWithBar
        month={month}
        lines={lines}
        ratesMissing={false}
        onMonth={setMonth}
        onEditTotal={() => {
          openIn('family')({ kind: 'total' });
        }}
      />
      {variant !== 1 && (
        <p className={p.caption}>
          <IconUsers size={16} stroke={1.7} aria-hidden />
          <span>
            {withOwn ? 'The family’s month: everyone’s' : 'Everyone’s'} spending in the family’s
            categories; anyone in the family can change the plan. Some of Andriy’s money is private
            and isn’t counted.
          </span>
        </p>
      )}
      <div className={classes.columns}>
        {wide && (
          <FitColumn fit className={classes.left}>
            {panels}
          </FitColumn>
        )}
        <div className={classes.groups}>
          {groups.map((group) => (
            <FamilyGroup
              key={group.id}
              group={group}
              currency={lines.currency}
              ownLines={ownLines}
              onOpen={openIn('family')}
            />
          ))}
          {withOwn && <OwnRun lines={ownLines} onOpen={openIn('me')} />}
          {!wide && <div className={classes.narrowOnly}>{panels}</div>}
        </div>
      </div>
      {open?.what.kind === 'new' && (
        <NewBudgetDialog
          groupId={open.what.groupId}
          data={data}
          lines={dataLines}
          plan={planOf(data)}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
      {open && open.what.kind !== 'new' && (
        <EditBudgetDialog
          key={JSON.stringify(open)}
          target={open.what}
          data={data}
          lines={dataLines}
          plan={planOf(data)}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}

/** A family group: its head and its planned categories, as the app's groups; each line per the variant. */
function FamilyGroup({
  group,
  currency,
  ownLines,
  onOpen,
}: {
  group: GroupLine;
  currency: string;
  ownLines: MonthLines;
  onOpen: (open: Open) => void;
}) {
  const { t } = useTranslation();
  const rows = group.categories.filter((c) => c.budget != null);
  const withoutBudget = group.categories.some((c) => c.budget == null);
  const ownOf = (id: string) =>
    ownLines.groups.flatMap((g) => g.categories).find((c) => c.id === id && c.budget != null);
  return (
    <section className={classes.group} aria-label={group.name}>
      <FamilyLine
        line={group}
        currency={currency}
        head
        name={<span className={classes.groupName}>{group.name}</span>}
        onClick={() => {
          onOpen({ kind: 'group', id: group.id });
        }}
      />
      {(rows.length > 0 || withoutBudget) && (
        <div className={classes.groupBody}>
          {rows.map((category) => (
            <FamilyLine
              key={category.id}
              line={category}
              currency={currency}
              own={ownOf(category.id)}
              name={<span>{category.name}</span>}
              onClick={() => {
                onOpen({ kind: 'category', id: category.id });
              }}
            />
          ))}
          {group.unbudgeted > 0 && (
            <p className={classes.unbudgeted}>
              {t('budget.line.unbudgeted', { amount: moneyIn(currency)(group.unbudgeted) })}
            </p>
          )}
          {withoutBudget && (
            <UnstyledButton
              className={classes.more}
              aria-haspopup="dialog"
              onClick={() => {
                onOpen({ kind: 'new', groupId: group.id });
              }}
            >
              <IconPlus size={16} stroke={1.7} aria-hidden />
              {t(rows.length > 0 ? 'budget.line.another' : 'budget.line.first', {
                group: group.name,
              })}
            </UnstyledButton>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * One line of the family's plan. Variant 1: the bar split by who spent it, with whose parts under it; variant 2: the
 * app's bar, and "Your part" under a category in your own plan too; variant 3: that one gets a second, thin bar.
 */
function FamilyLine({
  line,
  currency,
  name,
  head,
  own,
  onClick,
}: {
  line: Line;
  currency: string;
  name: ReactNode;
  head?: boolean;
  own?: Line;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  const { variant, splits } = usePrototype();
  const money = moneyIn(currency);
  const split = splits[line.id];
  return (
    <UnstyledButton
      className={cx(classes.row, head ? classes.groupHead : '')}
      aria-haspopup="dialog"
      onClick={onClick}
    >
      <span className={classes.rowTop}>
        {name}
        <LeftAmount line={line} currency={currency} />
      </span>
      {variant === 1 && split ? (
        <SplitBar spent={line.spent} budget={line.budget} split={split} thick={head} />
      ) : (
        <Bar spent={line.spent} budget={line.budget} thick={head} />
      )}
      <span className={cx(classes.rowSub, p.sub)}>
        <span>
          {line.budget != null
            ? t('budget.line.of', { spent: money(line.spent), budget: money(line.budget) })
            : t('budget.line.noBudget')}
        </span>
        {variant === 1 && split && line.spent > 0 && <Whose split={split} currency={currency} />}
      </span>
      {own?.budget != null && variant === 2 && (
        <span className={p.yourPart}>
          Your part: {money(own.spent)} of {money(own.budget)}
          {own.left != null && (
            <span className={own.left < 0 ? classes.over : undefined}>
              {' '}
              ({own.left < 0 ? `${money(-own.left)} over` : `${money(own.left)} left`})
            </span>
          )}
        </span>
      )}
      {own?.budget != null && variant === 3 && (
        <span className={p.ownTrack}>
          <span className={p.ownTop}>
            <span>Your own limit</span>
            <span className={cx(classes.num, (own.left ?? 0) < 0 ? classes.over : '')}>
              {(own.left ?? 0) < 0
                ? t('budget.amount.over', { amount: money(-(own.left ?? 0)) })
                : t('budget.amount.left', { amount: money(own.left ?? 0) })}{' '}
              <span className={classes.dim}>of {money(own.budget)}</span>
            </span>
          </span>
          <span className={p.thin}>
            <Bar spent={own.spent} budget={own.budget} />
          </span>
        </span>
      )}
    </UnstyledButton>
  );
}

function LeftAmount({ line, currency }: { line: Line; currency: string }) {
  const { t } = useTranslation();
  const money = moneyIn(currency);
  if (line.left == null)
    return (
      <span className={cx(classes.amount, classes.dim, classes.num)}>
        {line.spent !== 0
          ? t('budget.amount.spent', { amount: money(line.spent) })
          : t('budget.amount.nothingSpent')}
      </span>
    );
  return (
    <span className={classes.amount}>
      <span className={cx(classes.num, line.left < 0 ? classes.over : '')}>
        {line.left < 0
          ? t('budget.amount.over', { amount: money(-line.left) })
          : t('budget.amount.left', { amount: money(line.left) })}
      </span>
    </span>
  );
}

/** Variant 1: spent as two pieces, yours (the text colour) and Andriy's (its lighter shade). */
function SplitBar({
  spent,
  budget,
  split,
  thick,
}: {
  spent: number;
  budget: number | null;
  split: Split;
  thick?: boolean;
}) {
  if (budget == null || budget <= 0) return <Bar spent={spent} budget={budget} thick={thick} />;
  const scale = Math.max(budget, spent);
  const width = (value: number) => `${String(Math.round((value / scale) * 1000) / 10)}%`;
  return (
    <span
      className={p.split}
      data-thick={thick ? true : undefined}
      data-over={spent > budget || undefined}
      aria-hidden
    >
      <span className={p.you} style={{ width: width(split.you) }} />
      <span className={p.them} style={{ width: width(split.andriy) }} />
    </span>
  );
}

/** Whose the spending is, under a line: "You 2 140 ₴  Andriy 7 720 ₴" with the bar's two shades. */
function Whose({ split, currency }: { split: Split; currency: string }) {
  const money = moneyIn(currency);
  return (
    <span className={p.whose}>
      {split.you > 0 && (
        <span>
          <i className={p.you} aria-hidden />
          You {money(split.you)}
        </span>
      )}
      {split.andriy > 0 && (
        <span>
          <i className={p.them} aria-hidden />
          Andriy {money(split.andriy)}
        </span>
      )}
    </span>
  );
}

/** Variant 1's panel: the month's family spending by person. */
function WhoSpent({ lines, splits }: { lines: MonthLines; splits: Record<string, Split> }) {
  const money = moneyIn(lines.currency);
  const sum = lines.groups.reduce(
    (acc, g) => ({
      you: acc.you + (splits[g.id]?.you ?? 0),
      andriy: acc.andriy + (splits[g.id]?.andriy ?? 0),
    }),
    { you: 0, andriy: 0 },
  );
  const total = sum.you + sum.andriy;
  return (
    <section className={p.panel} aria-labelledby="who-spent">
      <h2 id="who-spent" className={p.panelTitle}>
        Who spent it
      </h2>
      <SplitBar spent={total} budget={total} split={sum} thick />
      <dl className={p.people}>
        <div>
          <dt>
            <i className={p.you} aria-hidden />
            You
          </dt>
          <dd className={classes.num}>{money(sum.you)}</dd>
        </div>
        <div>
          <dt>
            <i className={p.them} aria-hidden />
            Andriy
          </dt>
          <dd className={classes.num}>{money(sum.andriy)}</dd>
        </div>
      </dl>
    </section>
  );
}

/** Variant 3's panel: your own month in one line, beside the family's. */
function OwnSummary({ lines }: { lines: MonthLines }) {
  const money = moneyIn(lines.currency);
  const { total } = lines;
  return (
    <section className={p.panel} aria-labelledby="own-month">
      <h2 id="own-month" className={p.panelTitle}>
        Your own month
      </h2>
      {total.budget != null && total.left != null && (
        <>
          <span className={p.ownTop}>
            <span>{money(total.left)} left</span>
            <span className={classes.dim}>of {money(total.budget)}</span>
          </span>
          <Bar spent={total.spent} budget={total.budget} />
        </>
      )}
      <a className={p.jump} href="#only-yours">
        Your own categories: Only yours
      </a>
    </section>
  );
}

/** Variant 3: after a dashed rule, your own plan's categories that aren't the family's. */
function OwnRun({ lines, onOpen }: { lines: MonthLines; onOpen: (open: Open) => void }) {
  const { t } = useTranslation();
  const { familyIds } = usePrototype();
  const money = moneyIn(lines.currency);
  const groups = lines.groups
    .map((g) => ({ ...g, categories: g.categories.filter((c) => !familyIds.has(c.id)) }))
    .filter((g) => g.categories.length > 0);
  const { total } = lines;
  return (
    <>
      <div className={p.runHead} id="only-yours">
        <h2 className={p.runTitle}>Only yours</h2>
        <UnstyledButton
          className={p.runTotal}
          aria-haspopup="dialog"
          onClick={() => {
            onOpen({ kind: 'total' });
          }}
        >
          {total.left != null && total.budget != null
            ? `${money(total.left)} left of your ${money(total.budget)}`
            : 'Set your own total'}
        </UnstyledButton>
        <p className={p.runText}>
          Your own categories, and your own limit on a family one (it shows under the family’s line
          above). Andriy doesn’t see this plan.
        </p>
      </div>
      {groups.map((group) => {
        const rows = group.categories.filter((c) => c.budget != null);
        return (
          <section key={group.id} className={classes.group} aria-label={`${group.name}, yours`}>
            <FamilyLine
              line={group}
              currency={lines.currency}
              head
              name={<span className={classes.groupName}>{group.name}</span>}
              onClick={() => {
                onOpen({ kind: 'group', id: group.id });
              }}
            />
            <div className={classes.groupBody}>
              {rows.map((category) => (
                <FamilyLine
                  key={category.id}
                  line={category}
                  currency={lines.currency}
                  name={<span>{category.name}</span>}
                  onClick={() => {
                    onOpen({ kind: 'category', id: category.id });
                  }}
                />
              ))}
              {group.categories.some((c) => c.budget == null) && (
                <UnstyledButton
                  className={classes.more}
                  aria-haspopup="dialog"
                  onClick={() => {
                    onOpen({ kind: 'new', groupId: group.id });
                  }}
                >
                  <IconPlus size={16} stroke={1.7} aria-hidden />
                  {t(rows.length > 0 ? 'budget.line.another' : 'budget.line.first', {
                    group: group.name,
                  })}
                </UnstyledButton>
              )}
            </div>
          </section>
        );
      })}
    </>
  );
}
