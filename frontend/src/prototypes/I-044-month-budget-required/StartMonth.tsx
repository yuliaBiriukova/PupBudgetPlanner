import { Button } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';
import { formatMoney } from '../../shared/format/money';
import { ResponsiveDialog } from '../../shared/ui/ResponsiveDialog';
import { monthName, parseBudget, rateOf } from '../../features/budget/budget';
import { useSetBudget, useStartMonth, type MonthBudgetData } from '../../features/budget/budgetApi';
import classes from '../../features/budget/Budget.module.css';
import { IssueText } from '../../features/budget/parts';
import { usePlanScope } from '../../features/budget/scope';
import { BudgetAmount, TOTAL_HINT, TOTAL_LABEL, TOTAL_MISSING } from './BudgetDialogs';
import s from './I044.module.css';
import { usePrototype } from './variant';

/**
 * Starts the month: from last month (its budget, groups and categories), or empty with the budget typed. The app will
 * do it in one request; here the budget goes first, then the start.
 */
function useStart(data: MonthBudgetData) {
  const scope = usePlanScope();
  const start = useStartMonth(scope);
  const setBudget = useSetBudget(data.month, scope);
  const name = monthName(data.month);
  const from = data.startFrom && monthName(data.startFrom);
  const failed = () =>
    notifications.show({
      color: 'red',
      message: 'Couldn’t plan the month. Check the connection and try again.',
    });
  return {
    pending: start.isPending || setBudget.isPending,
    copying: start.isPending && start.variables.copyLast,
    fromLast: (budget?: { amount: number; currency: string }) => {
      const copy = () => {
        start.mutate(
          { month: data.month, copyLast: true },
          {
            onSuccess: () => {
              if (from)
                notifications.show({
                  message: `${name} starts from ${from}’s plan. Change what you need.`,
                });
            },
            onError: failed,
          },
        );
      };
      if (!budget) {
        copy();
        return;
      }
      setBudget.mutate(
        {
          target: { kind: 'total' },
          amount: budget.amount,
          ...(budget.currency === data.currency ? {} : { currency: budget.currency }),
        },
        { onSuccess: copy, onError: failed },
      );
    },
    empty: (amount: number, currency: string, onDone?: () => void) => {
      setBudget.mutate(
        {
          target: { kind: 'total' },
          amount,
          ...(currency === data.currency ? {} : { currency }),
        },
        {
          onSuccess: () => {
            start.mutate(
              { month: data.month, copyLast: false },
              { onSuccess: onDone, onError: failed },
            );
          },
          onError: failed,
        },
      );
    },
  };
}

/** The month's budget field: what you expect to earn, its currency beside it, and the red line when it's missing. */
function BudgetField({
  data,
  text,
  onText,
  currency,
  onCurrency,
  missing,
  hint,
  autoFocus,
}: {
  data: MonthBudgetData;
  text: string;
  onText: (text: string) => void;
  currency: string;
  onCurrency: (code: string) => void;
  missing: boolean;
  /** "What you expect to earn" under the field, where no heading asks it. */
  hint?: boolean;
  autoFocus?: boolean;
}) {
  return (
    <>
      <BudgetAmount
        data={data}
        label={TOTAL_LABEL}
        text={text}
        onText={onText}
        currency={currency}
        onCurrency={onCurrency}
        rate={rateOf(data, currency)}
        error={missing || undefined}
        autoFocus={autoFocus}
      />
      {missing ? (
        <IssueText>{TOTAL_MISSING}</IssueText>
      ) : (
        hint && <p className={s.hint}>{TOTAL_HINT}</p>
      )}
    </>
  );
}

/** The field's state: its text and currency, and whether Start was pressed without a budget. */
function useBudgetField(data: MonthBudgetData) {
  const [text, setText] = useState('');
  const [currency, setCurrency] = useState(data.currency);
  const [tried, setTried] = useState(false);
  const amount = parseBudget(text);
  return {
    text,
    setText,
    currency,
    setCurrency,
    amount,
    missing: tried && amount == null,
    tried: () => {
      setTried(true);
    },
  };
}

/** A month never planned, in the variant's direction. */
export function NotPlanned({ data }: { data: MonthBudgetData }) {
  const { variant } = usePrototype();
  if (variant === 3) return <EarnFirst data={data} />;
  return <AskOnStart data={data} />;
}

/**
 * Variants 1 and 2: Start from … (copies the budget, shown in the text) or Start empty, which asks for the budget —
 * in place on the page (1) or in a dialog of its own (2).
 */
function AskOnStart({ data }: { data: MonthBudgetData }) {
  const { variant, lastTotal } = usePrototype();
  const start = useStart(data);
  const field = useBudgetField(data);
  const [asking, setAsking] = useState(false);
  const name = monthName(data.month);
  const from = data.startFrom && monthName(data.startFrom);
  const submit = () => {
    field.tried();
    if (field.amount == null) return;
    start.empty(field.amount, field.currency);
  };

  if (variant === 1 && asking)
    return (
      <form
        className={s.inPlace}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <h2 className={classes.emptyTitle}>How much do you expect to earn in {name}?</h2>
        <p className={classes.emptyText}>
          It’s the month’s budget: the groups and jars share it. You can change it later.
        </p>
        <div className={s.field}>
          <BudgetField
            data={data}
            text={field.text}
            onText={field.setText}
            currency={field.currency}
            onCurrency={field.setCurrency}
            missing={field.missing}
            autoFocus
          />
        </div>
        <div className={classes.emptyButtons}>
          <Button
            variant="quiet"
            onClick={() => {
              setAsking(false);
            }}
          >
            Back
          </Button>
          <Button type="submit" loading={start.pending}>
            Start {name}
          </Button>
        </div>
      </form>
    );

  return (
    <div className={classes.empty}>
      <h2 className={classes.emptyTitle}>{name} has no budget yet</h2>
      <p className={classes.emptyText}>
        {from
          ? `Start from ${from}’s: the same budget (${formatMoney(lastTotal, data.currency)}), groups and categories. Then change any line you need.`
          : 'Start with what you expect to earn this month, then plan the groups.'}
      </p>
      <div className={classes.emptyButtons}>
        {from && (
          <Button
            loading={start.copying}
            onClick={() => {
              start.fromLast();
            }}
          >
            Start from {from}
          </Button>
        )}
        <Button
          variant={from ? 'quiet' : 'filled'}
          onClick={() => {
            setAsking(true);
          }}
        >
          Start empty
        </Button>
      </div>
      {(variant === 2 || variant === 4) && (
        <ResponsiveDialog
          opened={asking}
          onClose={() => {
            setAsking(false);
          }}
          title={`Plan ${name}`}
          footer={
            <div className={classes.dialogButtons}>
              <Button
                variant="quiet"
                className={classes.push}
                onClick={() => {
                  setAsking(false);
                }}
              >
                Cancel
              </Button>
              <Button loading={start.pending} onClick={submit}>
                Start {name}
              </Button>
            </div>
          }
        >
          <BudgetField
            data={data}
            text={field.text}
            onText={field.setText}
            currency={field.currency}
            onCurrency={field.setCurrency}
            missing={field.missing}
            hint
            autoFocus
          />
          <ul className={classes.facts}>
            <li>The groups and jars share it. You can change it later.</li>
          </ul>
        </ResponsiveDialog>
      )}
    </div>
  );
}

/**
 * Variant 3 "Earn first": the page asks what you expect to earn before anything else, big, as the month's first line;
 * Start from … with it empty copies last month's budget, with a figure typed keeps last month's groups under the new
 * budget; Start empty needs the figure.
 */
function EarnFirst({ data }: { data: MonthBudgetData }) {
  const { lastTotal } = usePrototype();
  const start = useStart(data);
  const field = useBudgetField(data);
  const name = monthName(data.month);
  const from = data.startFrom && monthName(data.startFrom);
  return (
    <div className={s.earnFirst}>
      <h2 className={classes.emptyTitle}>How much do you expect to earn in {name}?</h2>
      <div className={s.bigField}>
        <BudgetField
          data={data}
          text={field.text}
          onText={field.setText}
          currency={field.currency}
          onCurrency={field.setCurrency}
          missing={field.missing}
        />
      </div>
      <p className={classes.emptyText}>
        {from
          ? field.amount == null
            ? `${from} expected ${formatMoney(lastTotal, data.currency)}. Start from ${from} to keep it with its groups and categories, or type this month’s.`
            : `Start from ${from} to keep its groups and categories under this budget.`
          : 'Then plan the groups and jars inside it.'}
      </p>
      <div className={classes.emptyButtons}>
        {from && (
          <Button
            loading={start.copying}
            onClick={() => {
              start.fromLast(
                field.amount == null
                  ? undefined
                  : { amount: field.amount, currency: field.currency },
              );
            }}
          >
            Start from {from}
          </Button>
        )}
        <Button
          variant={from ? 'quiet' : 'filled'}
          loading={start.pending && !start.copying}
          onClick={() => {
            field.tried();
            if (field.amount == null) return;
            start.empty(field.amount, field.currency);
          }}
        >
          Start empty
        </Button>
      </div>
    </div>
  );
}
