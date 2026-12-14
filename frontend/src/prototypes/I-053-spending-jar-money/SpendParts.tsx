import { Button, Checkbox, SegmentedControl, Tooltip, UnstyledButton } from '@mantine/core';
import { IconCalculatorOff } from '@tabler/icons-react';
import { moneyIn, monthName } from '../../features/budget/budget';
import made from '../../features/budget/BudgetMade.module.css';
import budget from '../../features/budget/Budget.module.css';
import toBudget from '../../features/budget/ToBudget.module.css';
import tx from '../../features/transactions/TransactionsPage.module.css';
import { useBudgetsToAdd } from '../../features/budget/toBudgetData';
import { useTransactionForm } from '../../features/transactions/transactionForm';
import { cx } from '../../shared/ui/cx';
import { expenseName, notCountedIn, sumOf, useFinal, useSpend, type SavedExpense } from './spend';
import classes from './Spend.module.css';

const MINE = { on: true, whose: 'Mine' as const };

/** The month's budget a take-out or an expense on `date` goes with, when that month is planned. */
function usePlannedMonth(date: string) {
  const { month, data } = useBudgetsToAdd(date, MINE);
  if (data?.total == null) return null;
  return { month, total: data.total, money: moneyIn(data.totalCurrency ?? data.currency) };
}

/** "(85 000 ₴ → 117 000 ₴)", the budget now in grey and with the money in green, as I-049's income box. */
function Amounts({
  was,
  adds,
  money,
}: {
  was: number;
  adds: number;
  money: (n: number) => string;
}) {
  return (
    <span className={toBudget.amounts} aria-live="polite">
      (<span className={toBudget.num}>{money(was)}</span>
      {adds > 0 && (
        <>
          {' → '}
          <b className={toBudget.num}>{money(was + adds)}</b>
        </>
      )}
      )
    </span>
  );
}

/* ================= The Take out window ================= */

/** Variant 1: a check box under the account, as I-049's income box. */
export function TakeOutBox({
  amount,
  date,
  on,
  onChange,
}: {
  amount: number;
  date: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const planned = usePlannedMonth(date);
  const final = useFinal();
  if (!planned) return null;
  return (
    <div className={toBudget.option}>
      <Checkbox
        className={toBudget.box}
        label={
          <>
            Add to {monthName(planned.month)}’s budget{' '}
            <Amounts was={planned.total} adds={Math.max(0, amount)} money={planned.money} />
          </>
        }
        checked={on}
        onChange={(event) => {
          onChange(event.currentTarget.checked);
        }}
      />
      {on && !final && (
        <p className={toBudget.rate}>To spend this month, as the rest of its budget.</p>
      )}
    </div>
  );
}

/** Variant 2: where the money goes, said as a choice with the app's pill switch. */
export function TakeOutWhere({
  amount,
  date,
  account,
  on,
  onChange,
}: {
  amount: number;
  date: string;
  account: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const planned = usePlannedMonth(date);
  if (!planned) return null;
  const month = monthName(planned.month);
  return (
    <div className={classes.where}>
      <span className={classes.whereLabel}>The money becomes</span>
      <SegmentedControl
        fullWidth
        aria-label="The money becomes"
        value={on ? 'budget' : 'free'}
        onChange={(value) => {
          onChange(value === 'budget');
        }}
        data={[
          { value: 'free', label: 'Free money' },
          { value: 'budget', label: `${month}’s budget` },
        ]}
      />
      <p className={classes.whereSays}>
        {on ? (
          <>
            {month}’s budget{' '}
            <Amounts was={planned.total} adds={Math.max(0, amount)} money={planned.money} />, to
            spend this month.
          </>
        ) : (
          <>
            Free on {account}, to use as you like. {month}’s budget doesn’t change.
          </>
        )}
      </p>
    </div>
  );
}

/** Variant 3: the *To spend* kind says what it does to the month. */
export function SpendSays({ amount, date }: { amount: number; date: string }) {
  const planned = usePlannedMonth(date);
  if (!planned)
    return <p className={classes.whereSays}>The month isn’t planned: the money becomes free.</p>;
  return (
    <p className={classes.spendSays}>
      Adds to {monthName(planned.month)}’s budget{' '}
      <Amounts was={planned.total} adds={Math.max(0, amount)} money={planned.money} />, to spend
      this month.
    </p>
  );
}

/* ================= The expense form ================= */

/** What a not-counted expense still does, under its box. */
function StillCounts({ account }: { account: string }) {
  return <p className={toBudget.rate}>Still in reports and in {account}’s balance.</p>;
}

/** Variant 1: a check box under the budget's line. */
export function NotCountedBox({
  date,
  account,
  on,
  onChange,
}: {
  date: string;
  account: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const planned = usePlannedMonth(date);
  const final = useFinal();
  if (!planned) return null;
  return (
    <div className={toBudget.option}>
      <Checkbox
        className={cx(toBudget.box, final && classes.boxTight)}
        label={`Don’t count in ${monthName(planned.month)}’s budget`}
        checked={on}
        onChange={(event) => {
          onChange(event.currentTarget.checked);
        }}
      />
      {on && !final && <StillCounts account={account} />}
    </div>
  );
}

/** Variant 2: a row of its own at the form's end, the app's pill switch. */
export function CountSwitch({
  date,
  account,
  on,
  onChange,
}: {
  date: string;
  account: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const planned = usePlannedMonth(date);
  if (!planned) return null;
  const month = monthName(planned.month);
  return (
    <div className={classes.countRow}>
      <span className={classes.whereLabel}>In {month}’s budget</span>
      <SegmentedControl
        fullWidth
        aria-label={`In ${month}’s budget`}
        value={on ? 'out' : 'in'}
        onChange={(value) => {
          onChange(value === 'out');
        }}
        data={[
          { value: 'in', label: 'Counted' },
          { value: 'out', label: 'Not counted' },
        ]}
      />
      {on && <StillCounts account={account} />}
    </div>
  );
}

/** Variant 3: a quiet button by the budget's line; once pressed the line says so and takes it back. */
export function NotCountedToggle({
  date,
  on,
  onChange,
}: {
  date: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const planned = usePlannedMonth(date);
  if (!planned) return null;
  const month = monthName(planned.month);
  return on ? (
    <div className={classes.toggleLine}>
      <span>
        <IconCalculatorOff size={16} stroke={1.7} aria-hidden className={classes.offIcon} />
        Not counted in {month}’s budget
      </span>
      <Button
        variant="quiet"
        size="compact-sm"
        className={classes.toggle}
        onClick={() => {
          onChange(false);
        }}
      >
        Count it
      </Button>
    </div>
  ) : (
    <div className={classes.toggleEnd}>
      <Button
        variant="quiet"
        size="compact-sm"
        className={classes.toggle}
        leftSection={<IconCalculatorOff size={16} stroke={1.7} aria-hidden />}
        onClick={() => {
          onChange(true);
        }}
      >
        Don’t count it
      </Button>
    </div>
  );
}

/* ================= The Budget page ================= */

/** The month's expenses left out of the budget, each with its amount, for a hint. */
function NotCountedTip({ items, money }: { items: SavedExpense[]; money: (n: number) => string }) {
  return (
    <dl className={made.sum}>
      {items.map((item) => (
        <div key={item.transaction.id}>
          <dt>{expenseName(item.transaction)}</dt>
          <dd>{money(item.transaction.amount)}</dd>
        </div>
      ))}
      <div className={made.total}>
        <dt>Still in reports</dt>
        <dd>{money(sumOf(items.map((item) => item.transaction)))}</dd>
      </div>
    </dl>
  );
}

function useNotCounted(month: string) {
  const { expenses } = useSpend();
  return notCountedIn(expenses, month);
}

/** Variant 1: beside *Spent*, as "13 654 ₴ into jars": "34 000 ₴ not counted", with a hint listing them. */
export function NotCountedAside({ month, currency }: { month: string; currency: string }) {
  const items = useNotCounted(month);
  if (items.length === 0) return null;
  const money = moneyIn(currency);
  return (
    <span className={budget.slipAbout}>
      <Tooltip
        label={<NotCountedTip items={items} money={money} />}
        position="bottom-start"
        withArrow
        events={{ hover: true, focus: true, touch: true }}
        classNames={{ tooltip: made.tip, arrow: made.tipArrow }}
      >
        <span className={made.figure} tabIndex={0}>
          {money(sumOf(items.map((item) => item.transaction)))} not counted
        </span>
      </Tooltip>
    </span>
  );
}

/** Variant 3: a quiet line under the income: "34 000 ₴ not counted in the budget: MacBook Air". */
export function NotCountedLine({ month, currency }: { month: string; currency: string }) {
  const items = useNotCounted(month);
  if (items.length === 0) return null;
  const money = moneyIn(currency);
  return (
    <p className={cx(tx.caption, budget.incomeLine, classes.slipLine)}>
      <b>{money(sumOf(items.map((item) => item.transaction)))}</b> not counted in the budget:{' '}
      <Tooltip
        label={<NotCountedTip items={items} money={money} />}
        position="bottom-start"
        withArrow
        events={{ hover: true, focus: true, touch: true }}
        classNames={{ tooltip: made.tip, arrow: made.tipArrow }}
      >
        <span className={made.figure} tabIndex={0}>
          {items.map((item) => expenseName(item.transaction)).join(', ')}
        </span>
      </Tooltip>
    </p>
  );
}

/** Variant 2: the end of *Spent outside the plan*: the expenses not counted, each opening its form. */
export function NotCountedList({ month, currency }: { month: string; currency: string }) {
  const items = useNotCounted(month);
  const form = useTransactionForm();
  if (items.length === 0) return null;
  const money = moneyIn(currency);
  return (
    <section className={classes.sub} aria-labelledby="not-counted-title">
      <div className={classes.subHead}>
        <h3 id="not-counted-title" className={classes.subTitle}>
          Not counted in the budget
        </h3>
        <span className={classes.subSum}>
          {money(sumOf(items.map((item) => item.transaction)))}
        </span>
      </div>
      <p className={classes.subLead}>Left out of the month on purpose; still in reports.</p>
      <ul className={classes.rows}>
        {items.map((item) => (
          <li key={item.transaction.id}>
            <UnstyledButton
              className={classes.row}
              onClick={() => {
                form.edit(item.transaction);
              }}
            >
              <IconCalculatorOff size={20} stroke={1.7} aria-hidden className={classes.offIcon} />
              <span className={classes.rowName}>
                {expenseName(item.transaction)}
                <small>{item.transaction.categoryName}</small>
              </span>
              <span className={classes.rowAmount}>{money(item.transaction.amount)}</span>
            </UnstyledButton>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ================= Transactions ================= */

/** The row's small mark after its category, for an expense left out of the budget. */
export function NotCountedMark({ id }: { id: string }) {
  const { expenses } = useSpend();
  if (!expenses.some((item) => item.notCounted && item.transaction.id === id)) return null;
  return (
    <IconCalculatorOff
      size={16}
      stroke={1.7}
      className={classes.mark}
      aria-label="Not counted in the budget"
      role="img"
    />
  );
}
