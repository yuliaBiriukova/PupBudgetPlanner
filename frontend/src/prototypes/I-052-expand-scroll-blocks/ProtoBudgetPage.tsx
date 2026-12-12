import { Button, Skeleton, UnstyledButton } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle, IconPlus, IconRefresh, IconTrash } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import tx from '../../features/transactions/TransactionsPage.module.css';
import { cx } from '../../shared/ui/cx';
import { FitColumn } from '../../shared/ui/FitColumn';
import {
  linesOf,
  moneyIn,
  monthName,
  planOf,
  thisMonth,
  type GroupLine,
  type Line,
} from '../../features/budget/budget';
import {
  familyMonthQuery,
  monthBudgetQuery,
  useStartMonth,
  type BudgetTarget,
  type FamilyMonthData,
  type MonthBudgetData,
} from '../../features/budget/budgetApi';
import classes from '../../features/budget/Budget.module.css';
import {
  DeletePlanDialog,
  EditBudgetDialog,
  NewBudgetDialog,
  StartMonthDialog,
} from '../../features/budget/BudgetDialogs';
import { Bar } from '../../features/budget/parts';
import { MonthHalves, OutsidePlan, PlanSplit, type BlockId } from './ProtoMonthColumn';
import expand from './Expand.module.css';
import { useKeepInPlace } from './keepInPlace';
import { useVariant } from './variant';
import { SlipWithBar } from '../../features/budget/BudgetSlip';
import { useBudgetMonth } from '../../features/budget/useBudgetMonth';
import { ReminderCard } from '../../features/budget/Reminder';
import { JarsPlan } from '../../features/jars/BudgetJars';
import { FAMILY, useWhose } from '../../features/family/whose';
import { FamilyBand, SplitBar, WhoSpent, WhoseParts } from '../../features/budget/FamilyParts';
import f from '../../features/budget/FamilyBudget.module.css';
import { PlanScopeContext, usePlanScope } from '../../features/budget/scope';

/** The desktop's two columns (Budget.module.css, 64em): the month on the left, the groups on the right. */
const WIDE_QUERY = '(min-width: 64em)';

/** What a dialog is open for: one budget, or a new one in a group. */
type Open = BudgetTarget | { kind: 'new'; groupId: string; categoryId?: string };

/**
 * The Budget page (F-033, final prototype): what's left of the month big with its bar, the groups and categories with
 * their budgets, spent and left, each line opening its own dialog; a month not planned offers to start from the last
 * planned one. Past months can be opened and changed; next month is the furthest it goes. In a family it follows the
 * Whose money lens (F-036): Family is the family's plan, which anyone in it plans and changes.
 */
export function BudgetPage() {
  // The kept choice holds while the family loads (whoseOf), so the page doesn't show your own plan first
  const { who } = useWhose();
  return who === FAMILY ? <FamilyBudget /> : <OwnBudget />;
}

/** Your own plan (F-033). */
function OwnBudget() {
  const [month, setMonth] = useBudgetMonth();
  const query = useQuery(monthBudgetQuery(month));
  return (
    <MonthView
      month={month}
      onMonth={setMonth}
      data={query.data}
      isPending={query.isPending}
      isError={query.isError}
      onRetry={() => {
        void query.refetch();
      }}
    />
  );
}

/**
 * The family's plan (F-036, final prototype): a band saying anyone can change it, then the page as your own, its lines'
 * bars split by who spent it and "Who spent it" in the month's column; its dialogs change the family's plan.
 */
function FamilyBudget() {
  const [month, setMonth] = useBudgetMonth();
  const query = useQuery(familyMonthQuery(month));
  return (
    <PlanScopeContext.Provider value="family">
      <FamilyBand family={query.data} />
      <MonthView
        month={month}
        onMonth={setMonth}
        data={query.data?.month}
        family={query.data}
        isPending={query.isPending}
        isError={query.isError}
        onRetry={() => {
          void query.refetch();
        }}
      />
    </PlanScopeContext.Provider>
  );
}

function MonthView({
  month,
  onMonth,
  data,
  family,
  isPending,
  isError,
  onRetry,
}: {
  month: string;
  onMonth: (month: string) => void;
  data: MonthBudgetData | undefined;
  family?: FamilyMonthData;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className={classes.page}>
      {/* Every state has the slip (owner's review of PR #115); a planned month's is in PlannedMonth, with Change budget */}
      {!data?.planned && (
        <SlipWithBar
          month={month}
          lines={data && linesOf(data)}
          loading={isPending}
          ratesMissing={data?.ratesMissing ?? false}
          onMonth={onMonth}
        />
      )}
      {isPending ? (
        <div
          className={classes.columns}
          role="status"
          aria-busy="true"
          aria-label={t('budget.loading')}
        >
          <div className={classes.groups}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} height={64} radius="md" />
            ))}
          </div>
        </div>
      ) : isError || !data ? (
        <div className={tx.errorBanner} role="alert">
          <IconAlertCircle size={20} stroke={1.7} aria-hidden />
          <div>
            <p>{t('budget.error')}</p>
            <UnstyledButton className={tx.textLink} onClick={onRetry}>
              <IconRefresh size={20} stroke={1.7} aria-hidden />
              {t('budget.retry')}
            </UnstyledButton>
          </div>
        </div>
      ) : data.planned ? (
        <PlannedMonth data={data} family={family} onMonth={onMonth} />
      ) : (
        <NotPlanned data={data} />
      )}
    </div>
  );
}

/**
 * A month never planned: start from the last planned one (its budget too, the text says how much), or empty, which asks
 * first for the month's budget, what you expect to earn (I-044).
 */
function NotPlanned({ data }: { data: MonthBudgetData }) {
  const { t } = useTranslation();
  const scope = usePlanScope();
  // The family's month says so (F-036)
  const context = scope === 'family' ? 'family' : undefined;
  const start = useStartMonth(scope);
  const name = monthName(data.month);
  const from = data.startFrom && monthName(data.startFrom);
  const [asking, setAsking] = useState(false);
  const budget =
    data.startFromTotal == null
      ? ''
      : moneyIn(data.startFromCurrency ?? data.currency)(data.startFromTotal);
  const copyLast = () => {
    start.mutate(
      { month: data.month, copyLast: true },
      {
        onSuccess: () => {
          if (from)
            notifications.show({
              message: t('budget.empty.started', { month: name, from, context }),
            });
        },
        onError: () => notifications.show({ color: 'red', message: t('budget.empty.error') }),
      },
    );
  };
  return (
    <div className={classes.empty}>
      <h2 className={classes.emptyTitle}>{t('budget.empty.title', { month: name, context })}</h2>
      <p className={classes.emptyText}>
        {from
          ? t('budget.empty.textFrom', { from, budget, context })
          : t('budget.empty.text', { context })}
      </p>
      <div className={classes.emptyButtons}>
        {from && (
          <Button loading={start.isPending} onClick={copyLast}>
            {t('budget.empty.startFrom', { from })}
          </Button>
        )}
        <Button
          variant={from ? 'quiet' : 'filled'}
          aria-haspopup="dialog"
          onClick={() => {
            setAsking(true);
          }}
        >
          {t('budget.empty.startEmpty')}
        </Button>
      </div>
      <StartMonthDialog
        key={String(asking)}
        data={data}
        opened={asking}
        onClose={() => {
          setAsking(false);
        }}
      />
    </div>
  );
}

function PlannedMonth({
  data,
  family,
  onMonth,
}: {
  data: MonthBudgetData;
  /** The family's month (F-036): whose the spending is, its own jars (F-037), and no reminder; anyone deletes it (I-045). */
  family?: FamilyMonthData;
  onMonth: (month: string) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<Open | null>(null);
  const [deleting, setDeleting] = useState(false);
  const lines = linesOf(data);
  const plan = planOf(data);
  // Every group open (owner's second review of PR #115: no accordions); those with nothing planned or spent last
  const quiet = (g: GroupLine) => g.budget == null && g.spent === 0;
  const groups = [
    ...lines.groups.filter((g) => !quiet(g)),
    ...lines.groups.filter((g) => quiet(g)),
  ];
  const isThisMonth = data.month === thisMonth();
  const wide = useMediaQuery(WIDE_QUERY, false, { getInitialValueInEffect: false });
  const variant = useVariant();
  // Final prototype: the open list; the column stops sticking while one is, as it's longer than the window
  const [listOpen, setListOpen] = useState<BlockId | null>(null);
  const keepInPlace = useKeepInPlace(listOpen);
  const close = () => {
    setOpen(null);
  };
  // The spending in categories without a budget, on the family's month too (I-046): its row opens New budget there
  const outside = (
    <OutsidePlan
      lines={lines}
      onNew={(groupId, categoryId) => {
        setOpen({ kind: 'new', groupId, categoryId });
      }}
    />
  );
  const lists = (
    <>
      <PlanSplit lines={lines} />
      {outside}
    </>
  );
  const deleteButton = (
    <UnstyledButton
      className={classes.more}
      aria-haspopup="dialog"
      onClick={() => {
        setDeleting(true);
      }}
    >
      <IconTrash size={16} stroke={1.7} aria-hidden />
      {t('budget.deletePlan.action', { month: monthName(data.month) })}
    </UnstyledButton>
  );

  return (
    <>
      <SlipWithBar
        month={data.month}
        lines={lines}
        income={data.income}
        ratesMissing={data.ratesMissing}
        onMonth={onMonth}
        onEditTotal={() => {
          setOpen({ kind: 'total' });
        }}
      />
      <div className={classes.columns}>
        {/* The desktop: the month's column sticks under the slim bar and fits the window, as Transactions' (FitColumn);
          its two lists share the room left, half each, each scrolling in it (I-047) */}
        {wide && (
          <FitColumn
            fit={listOpen == null}
            className={cx(classes.left, listOpen != null && expand.loose)}
          >
            {family && <WhoSpent family={family} />}
            <MonthHalves
              open={listOpen}
              onOpen={
                variant === 'final'
                  ? (next, from) => {
                      keepInPlace(from);
                      setListOpen(next);
                    }
                  : undefined
              }
              plan={<PlanSplit lines={lines} />}
              outside={
                lines.groups.some((g) => g.categories.some((c) => c.budget == null && c.spent > 0))
                  ? outside
                  : null
              }
            />
            <div className={classes.wideOnly}>
              {!family && isThisMonth && <ReminderCard />}
              {deleteButton}
            </div>
          </FitColumn>
        )}
        <div className={classes.groups}>
          {groups.map((group) => (
            <Group
              key={group.id}
              group={group}
              currency={data.currency}
              family={family}
              onOpen={setOpen}
            />
          ))}
          {/* The month's jars (F-034), after every group (owner's review of PR #116); the family's in its plan (F-037) */}
          <JarsPlan data={data} lines={lines} plan={plan} />
          {/* The phone and tablet: after the groups, so it doesn't push them down */}
          {/* The two panels after the groups on the phone and tablet too (owner's review of PR #115) */}
          {!wide && (
            <div className={classes.narrowOnly}>
              {family && <WhoSpent family={family} />}
              {lists}
              {!family && isThisMonth && <ReminderCard />}
              {deleteButton}
            </div>
          )}
        </div>
        <DeletePlanDialog
          month={data.month}
          opened={deleting}
          onClose={() => {
            setDeleting(false);
          }}
        />
        {open?.kind === 'new' && (
          <NewBudgetDialog
            key={`${open.groupId}-${open.categoryId ?? ''}`}
            groupId={open.groupId}
            categoryId={open.categoryId}
            data={data}
            lines={lines}
            plan={plan}
            onClose={close}
          />
        )}
        {open && open.kind !== 'new' && (
          <EditBudgetDialog
            key={JSON.stringify(open)}
            target={open}
            data={data}
            lines={lines}
            plan={plan}
            onClose={close}
          />
        )}
      </div>
    </>
  );
}

/**
 * A group (owner's reviews of PR #115): a card whose head is a line like a category's (left or over, a bar, "… of …")
 * but bigger, opening the group's dialog; then its categories with a budget, and + to add one more. A category without
 * a budget isn't listed: it comes in with + and goes out with Remove budget. Groups don't fold.
 */
function Group({
  group,
  currency,
  family,
  onOpen,
}: {
  group: GroupLine;
  currency: string;
  family?: FamilyMonthData;
  onOpen: (open: Open) => void;
}) {
  const { t } = useTranslation();
  const rows = group.categories.filter((c) => c.budget != null);
  const withoutBudget = group.categories.some((c) => c.budget == null);
  return (
    <section className={classes.group} aria-label={group.name} id={`budget-group-${group.id}`}>
      <LineButton
        line={group}
        currency={currency}
        name={<span className={classes.groupName}>{group.name}</span>}
        sumOnly={group.own == null && group.budget != null}
        family={family}
        head
        onClick={() => {
          onOpen({ kind: 'group', id: group.id });
        }}
      />
      {(rows.length > 0 || withoutBudget) && (
        <div className={classes.groupBody}>
          {rows.map((category) => (
            <LineButton
              key={category.id}
              line={category}
              currency={currency}
              name={<span>{category.name}</span>}
              family={family}
              testId="budget-row"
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

/** One budget's line: its name and left (or over), its bar, and "… of …" (or no budget). */
function LineButton({
  line,
  currency,
  name,
  sumOnly,
  family,
  head,
  testId,
  onClick,
}: {
  line: Line;
  currency: string;
  name: ReactNode;
  sumOnly?: boolean;
  /** The family's month (F-036): the bar split by who spent it, and their amounts under it. */
  family?: FamilyMonthData;
  /** A group's head: bigger, its bar thick. */
  head?: boolean;
  testId?: string;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  // A category's budget in another currency (I-041) shows in it, with the month's at today's rate
  const lineCurrency = line.currency ?? currency;
  const money = moneyIn(lineCurrency);
  const split = family?.splits[line.id];
  return (
    <UnstyledButton
      className={cx(classes.row, head ? classes.groupHead : '')}
      aria-haspopup="dialog"
      data-testid={testId}
      onClick={onClick}
    >
      <span className={classes.rowTop}>
        {name}
        <Amount line={line} currency={lineCurrency} sumOnly={sumOnly} />
      </span>
      {split ? (
        <SplitBar spent={line.spent} budget={line.budget} split={split} thick={head} />
      ) : (
        <Bar spent={line.spent} budget={line.budget} thick={head} />
      )}
      <span className={cx(classes.rowSub, split ? f.sub : '')}>
        <span>
          {line.budget == null
            ? t('budget.line.noBudget')
            : line.currency && line.inMonth != null
              ? t('budget.line.ofAbout', {
                  spent: money(line.spent),
                  budget: money(line.budget),
                  about: moneyIn(currency)(line.inMonth),
                })
              : t('budget.line.of', { spent: money(line.spent), budget: money(line.budget) })}
        </span>
        {split && line.spent > 0 && (
          <WhoseParts split={split} people={family.people} currency={lineCurrency} />
        )}
      </span>
    </UnstyledButton>
  );
}

/** Left (or over, red) on a line's right; without a budget what it spent, quiet. */
function Amount({ line, currency, sumOnly }: { line: Line; currency: string; sumOnly?: boolean }) {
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
      {sumOnly && <span className={classes.sumNote}>{t('budget.line.sumNote')}</span>}
    </span>
  );
}
