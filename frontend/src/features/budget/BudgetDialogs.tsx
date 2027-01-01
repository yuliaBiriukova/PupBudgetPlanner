import { Button, TextInput, UnstyledButton } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle, IconCheck } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useId, useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { currencySign, formatMoney } from '../../shared/format/money';
import { IssueText } from '../../shared/ui/IssueText';
import { CurrencyPicker } from '../../shared/ui/CurrencyPicker';
import pillClasses from '../../shared/ui/Pills.module.css';
import { ResponsiveDialog } from '../../shared/ui/ResponsiveDialog';
import { accountsQuery } from '../accounts/accountsApi';
import { yourCurrencies } from '../accounts/accountGroups';
import { today } from '../transactions/days';
import { nbuRate } from '../transactions/exchange';
import { ratesQuery } from '../transactions/transactionsApi';
import {
  budgetText,
  inMonthOf,
  moneyIn,
  monthName,
  newOverflows,
  parseBudget,
  rateOf,
  withBudget,
  type MonthLines,
  type Overflow,
  type Plan,
} from './budget';
import {
  addedSumOf,
  BudgetRefused,
  isNoRate,
  plannedTotalOf,
  useDeletePlan,
  useSetBudget,
  useStartMonth,
  type BudgetTarget,
  type MonthBudgetData,
} from './budgetApi';
import classes from './Budget.module.css';
import { WarningText } from './parts';
import { usePlanScope } from './scope';

const bold = { b: <b /> };

interface DialogProps {
  data: MonthBudgetData;
  lines: MonthLines;
  plan: Plan;
  onClose: () => void;
}

/** The currency each level's budget is kept in (I-042): the total's or a group's own; the month's by default. */
const keptCurrencyOf =
  (data: MonthBudgetData, lines: MonthLines) =>
  (overflow: Overflow): string =>
    overflow.groupId == null
      ? (data.totalCurrency ?? data.currency)
      : (lines.groups.find((g) => g.id === overflow.groupId)?.currency ?? data.currency);

/**
 * What goes over and by how much, in the owner's words (I-050): "This makes Daily living 1 500 ₴ over budget.", in the currency the level's budget is kept in
 * (`currencyOf`, I-042: a total in dollars says it in dollars), at today's NBU rate.
 */
function useOverflowText(data: MonthBudgetData, currencyOf: (overflow: Overflow) => string) {
  const { t } = useTranslation();
  const rateToday = useTodayRate(data);
  return (overflow: Overflow) => {
    const code = currencyOf(overflow);
    const rate = code === data.currency ? 1 : rateToday(code);
    const money = moneyIn(rate ? code : data.currency);
    const over = money(Math.round((overflow.inside - overflow.budget) / (rate ?? 1)));
    return t('budget.dialog.overBudget', {
      name: overflow.groupId == null ? monthName(data.month) : overflow.name,
      over,
    });
  };
}

/**
 * Units of the month's currency for one of `currency` at today's NBU rate (I-041): the day's rates the app keeps, else
 * those the month came with; none without a rate.
 */
function useTodayRate(data: MonthBudgetData) {
  const rates = useQuery(ratesQuery(today()));
  return (currency: string) =>
    currency === data.currency
      ? 1
      : ((rates.data ? nbuRate(currency, data.currency, rates.data.rates) : null) ??
        rateOf(data, currency));
}

/**
 * A budget's amount (a category's, I-041, a group's or the total, I-042) and, beside it, its currency, the month's by
 * default; in another one, what it comes to in the month's at today's NBU rate under it.
 */
function BudgetAmount({
  data,
  label,
  text,
  onText,
  currency,
  onCurrency,
  rate,
  placeholder,
  error,
  autoFocus,
}: {
  data: MonthBudgetData;
  /** The month's budget says what it is (I-044); a line's: "Budget for November". */
  label?: string;
  text: string;
  onText: (text: string) => void;
  currency: string;
  onCurrency: (code: string) => void;
  /** Of `currency` in the month's; none without one today. */
  rate: number | null;
  placeholder?: string;
  error?: boolean;
  autoFocus?: boolean;
}) {
  const { t } = useTranslation();
  const accounts = useQuery(accountsQuery);
  const value = parseBudget(text);
  const description: ReactNode =
    currency === data.currency
      ? undefined
      : rate == null
        ? t('budget.dialog.noRate', { currency })
        : value != null
          ? t('budget.dialog.inMonth', { amount: formatMoney(value * rate, data.currency) })
          : undefined;
  return (
    <div className={classes.amountRow}>
      <TextInput
        label={label ?? t('budget.dialog.budgetFor', { month: monthName(data.month) })}
        value={text}
        onChange={(event) => {
          onText(budgetText(parseBudget(event.currentTarget.value)));
        }}
        placeholder={placeholder}
        inputMode="numeric"
        rightSection={currencySign(currency)}
        className={classes.amountInput}
        // The currency picker's label (CurrencyPicker.module.css), so the two fields line up
        classNames={{ label: classes.amountLabel }}
        description={description}
        inputWrapperOrder={['label', 'input', 'description', 'error']}
        error={(error ?? (currency !== data.currency && rate == null)) ? true : undefined}
        data-autofocus={autoFocus ?? undefined}
      />
      <CurrencyPicker
        label={t('budget.dialog.currency')}
        sheetTitle={t('budget.dialog.currency')}
        value={currency}
        onChange={onCurrency}
        currencies={accounts.data?.currencies ?? [data.currency, currency]}
        yours={accounts.data ? yourCurrencies(accounts.data) : [data.currency]}
        codeOnly
      />
    </div>
  );
}

/**
 * One budget's dialog (a sheet on the phone): its amount, what it sits in and what's inside it. An amount that doesn't
 * fit warns in orange as it is typed and still saves (I-050); Remove budget takes it away. A category's budget
 * (I-041), a group's and the total (I-042) can be in another currency.
 */
export function EditBudgetDialog({
  target,
  data,
  lines,
  plan,
  onClose,
}: DialogProps & { target: BudgetTarget }) {
  const { t } = useTranslation();
  const money = moneyIn(data.currency);
  const scope = usePlanScope();
  // The family's budget is what the family expects to earn together (I-044)
  const context = scope === 'family' ? 'family' : undefined;
  const save = useSetBudget(data.month, scope);
  const group =
    target.kind === 'group'
      ? lines.groups.find((g) => g.id === target.id)
      : target.kind === 'category'
        ? lines.groups.find((g) => g.categories.some((c) => c.id === target.id))
        : undefined;
  const category =
    target.kind === 'category' ? group?.categories.find((c) => c.id === target.id) : undefined;
  // Each budget is kept in its own currency (I-041, I-042), as it is: the total's, a group's own or a category's
  const line = target.kind === 'category' ? category : target.kind === 'group' ? group : undefined;
  // I-060: a total summed in the month's currency is still planned, and changed, in its own
  const keptIn =
    target.kind === 'total'
      ? (data.plannedCurrency ?? lines.total.kept?.currency ?? data.currency)
      : (line?.currency ?? data.currency);
  // The month's budget as planned: the incomes added to it (I-049) stay on top of what is typed
  const current =
    target.kind === 'total'
      ? plannedTotalOf(data)
      : target.kind === 'group'
        ? (group?.own ?? null)
        : target.kind === 'category'
          ? (category?.budget ?? null)
          : (plan.jars[target.id] ?? null);
  const rateToday = useTodayRate(data);
  const [text, setText] = useState(budgetText(current));
  // A new budget starts in the month's currency, whatever the total's is (I-042)
  const [currency, setCurrency] = useState(keptIn);
  const [tried, setTried] = useState(false);
  const value = parseBudget(text);
  const rate = rateToday(currency);
  const hasCurrency = target.kind !== 'jar';
  const noRate = hasCurrency && rate == null;
  // The rules count every budget in the month's currency at today's rate (I-041, I-042), the total with the incomes
  // added to it (I-049); each part on its own in the month's currency once they are in different ones (I-060)
  const added =
    target.kind !== 'total'
      ? 0
      : data.plannedCurrency
        ? data.added.reduce((sum, income) => sum + income.inMonth, 0)
        : addedSumOf(data) * (rateToday(keptIn) ?? 0);
  const inMonth = value == null || !hasCurrency ? value : value * (rate ?? 0) + added;
  const issues = newOverflows(plan, withBudget(plan, target, inMonth), data);
  // Every planned month has its budget (I-044): it is changed, not removed
  const missing = target.kind === 'total' && value == null;
  // An overflow of the level being changed is said in the currency picked for it
  const stored = keptCurrencyOf(data, lines);
  const overflowText = useOverflowText(data, (overflow) =>
    (overflow.groupId == null && target.kind === 'total') ||
    (target.kind === 'group' && overflow.groupId === target.id)
      ? currency
      : stored(overflow),
  );
  const name =
    target.kind === 'total'
      ? t('budget.dialog.totalTitle', { month: monthName(data.month) })
      : ((category ?? group)?.name ?? '');
  // What was spent against it, in the currency it is kept in
  const spentMoney = moneyIn(target.kind === 'total' && !lines.total.kept ? data.currency : keptIn);
  const spent =
    target.kind === 'total'
      ? (lines.total.kept?.spent ?? lines.total.spent)
      : ((category ?? group)?.spent ?? 0);
  // The group's own budget in the month's currency, and its other categories' budgets, for how much still fits
  const groupOwn = group?.own == null ? null : inMonthOf(group);
  const others = (group?.categories ?? [])
    .filter((c) => c.id !== category?.id)
    .reduce((sum, c) => sum + (plan.categories[c.id] ?? 0), 0);

  const submit = (amount: number | null) => {
    // The month's currency is what no currency means (I-041, I-042)
    save.mutate(
      hasCurrency && currency !== data.currency ? { target, amount, currency } : { target, amount },
      { onSuccess: onClose },
    );
  };

  return (
    <ResponsiveDialog
      opened
      onClose={onClose}
      title={name}
      footer={
        <div className={classes.dialogButtons}>
          {current != null && target.kind !== 'total' && (
            <Button
              variant="danger-quiet"
              loading={save.isPending && save.variables.amount == null}
              onClick={() => {
                submit(null);
              }}
            >
              {t('budget.dialog.remove')}
            </Button>
          )}
          <Button variant="quiet" onClick={onClose} className={classes.push}>
            {t('budget.dialog.cancel')}
          </Button>
          <Button
            loading={save.isPending && save.variables.amount != null}
            onClick={() => {
              setTried(true);
              if (missing || (noRate && value != null)) return;
              submit(value);
            }}
          >
            {t('budget.dialog.save')}
          </Button>
        </div>
      }
    >
      {hasCurrency ? (
        <BudgetAmount
          data={data}
          label={target.kind === 'total' ? t('budget.dialog.totalLabel') : undefined}
          text={text}
          onText={setText}
          currency={currency}
          onCurrency={setCurrency}
          rate={rate}
          placeholder={
            target.kind === 'category' || target.kind === 'total'
              ? undefined
              : group && group.inside > 0 && currency === data.currency
                ? t('budget.dialog.insidePlaceholder', { amount: budgetText(group.inside) })
                : t('budget.dialog.noBudget')
          }
          error={(tried && missing) || undefined}
          autoFocus
        />
      ) : (
        <TextInput
          label={t('budget.dialog.budgetFor', { month: monthName(data.month) })}
          value={text}
          onChange={(event) => {
            setText(budgetText(parseBudget(event.currentTarget.value)));
          }}
          placeholder={t('budget.dialog.noBudget')}
          inputMode="numeric"
          rightSection={currencySign(data.currency)}
          className={classes.amountInput}
          data-autofocus
        />
      )}
      {/* What the month's budget is, under its field: kept out of the label so the two fields line up on a phone */}
      {tried && missing ? (
        <IssueText className={classes.issue}>
          {t('budget.dialog.totalMissing', { context })}
        </IssueText>
      ) : (
        target.kind === 'total' && (
          <p className={classes.totalHint}>{t('budget.dialog.totalHint', { context })}</p>
        )
      )}
      {issues.map((issue) => (
        <WarningText key={issue.groupId ?? 'total'}>{overflowText(issue)}</WarningText>
      ))}
      <SaveError error={save.error} />
      <ul className={classes.facts}>
        <li>
          <Trans
            i18nKey="budget.dialog.spentSoFar"
            values={{ amount: spentMoney(spent) }}
            components={bold}
          />
        </li>
        {target.kind === 'group' && group && (
          <li>
            <Trans
              i18nKey="budget.dialog.groupInside"
              values={{ amount: money(group.inside) }}
              components={bold}
            />
          </li>
        )}
        {target.kind === 'category' && group && (
          <li>
            {groupOwn != null ? (
              <Trans
                i18nKey="budget.dialog.fitsInGroup"
                values={{
                  group: group.name,
                  budget: money(groupOwn),
                  others: money(others),
                  fits: money(Math.max(0, groupOwn - others)),
                }}
                components={bold}
              />
            ) : (
              t('budget.dialog.onlyTotal', { group: group.name })
            )}
          </li>
        )}
        {target.kind === 'total' && (
          <li>
            <Trans
              i18nKey={
                lines.jarsPlanned > 0
                  ? 'budget.dialog.groupsAndJarsTake'
                  : 'budget.dialog.groupsTake'
              }
              values={{ amount: money(lines.planned), jars: money(lines.jarsPlanned) }}
              components={bold}
            />
          </li>
        )}
      </ul>
    </ResponsiveDialog>
  );
}

/**
 * "Budget for another … category": the group's categories without a budget as pills, the budget under them, and how
 * much still fits in the group. Save asks for a category first; an amount that doesn't fit warns, as in the other
 * dialogs, and still saves (I-050).
 */
export function NewBudgetDialog({
  groupId,
  categoryId,
  data,
  lines,
  plan,
  onClose,
}: DialogProps & {
  groupId: string;
  /** Picked to begin with (from Spent outside the plan). */ categoryId?: string;
}) {
  const { t } = useTranslation();
  const money = moneyIn(data.currency);
  const overflowText = useOverflowText(data, keptCurrencyOf(data, lines));
  const save = useSetBudget(data.month, usePlanScope());
  const rateToday = useTodayRate(data);
  const [picked, setPicked] = useState<string | null>(categoryId ?? null);
  const [text, setText] = useState('');
  const [currency, setCurrency] = useState(data.currency);
  const [tried, setTried] = useState(false);
  const pillsId = useId();
  const group = lines.groups.find((g) => g.id === groupId);
  if (!group) return null;
  const choices = group.categories.filter((c) => c.budget == null);
  const category = choices.find((c) => c.id === picked);
  const value = parseBudget(text);
  const rate = rateToday(currency);
  // The rules count it in the month's currency (I-041)
  const inMonth = value == null ? null : value * (rate ?? 0);
  const issues = picked
    ? newOverflows(plan, withBudget(plan, { kind: 'category', id: picked }, inMonth), data)
    : [];
  const others = group.categories.reduce((sum, c) => sum + (plan.categories[c.id] ?? 0), 0);
  // The group's own budget in the month's currency (I-042)
  const groupOwn = group.own == null ? null : inMonthOf(group);

  return (
    <ResponsiveDialog
      opened
      onClose={onClose}
      title={t('budget.dialog.newTitle', { group: group.name })}
      footer={
        <div className={classes.dialogButtons}>
          <Button variant="quiet" onClick={onClose} className={classes.push}>
            {t('budget.dialog.cancel')}
          </Button>
          <Button
            loading={save.isPending}
            onClick={() => {
              setTried(true);
              if (!picked || value == null || rate == null) return;
              save.mutate(
                {
                  target: { kind: 'category', id: picked },
                  amount: value,
                  ...(currency !== data.currency ? { currency } : {}),
                },
                { onSuccess: onClose },
              );
            }}
          >
            {t('budget.dialog.save')}
          </Button>
        </div>
      }
    >
      <div className={classes.pickHead}>
        <h3 className={classes.pickLabel} id={pillsId}>
          {t('budget.dialog.category')}
        </h3>
        {tried && !picked && (
          <span className={classes.pickError}>
            <IconAlertCircle size={16} stroke={1.7} aria-hidden />
            {t('budget.dialog.pickCategory')}
          </span>
        )}
      </div>
      <div className={pillClasses.pills} role="radiogroup" aria-labelledby={pillsId}>
        {choices.map((c) => (
          <UnstyledButton
            key={c.id}
            role="radio"
            className={pillClasses.pill}
            aria-checked={c.id === picked}
            onClick={() => {
              setPicked(c.id);
            }}
          >
            {c.id === picked && <IconCheck size={16} stroke={1.7} aria-hidden />}
            {c.name}
          </UnstyledButton>
        ))}
      </div>
      <div className={classes.newField}>
        <BudgetAmount
          data={data}
          text={text}
          onText={setText}
          currency={currency}
          onCurrency={setCurrency}
          rate={rate}
          error={(tried && picked != null && value == null) || undefined}
        />
      </div>
      {tried && picked != null && value == null && (
        <IssueText className={classes.issue}>{t('budget.dialog.typeBudget')}</IssueText>
      )}
      {issues.map((issue) => (
        <WarningText key={issue.groupId ?? 'total'}>{overflowText(issue)}</WarningText>
      ))}
      <SaveError error={save.error} />
      <ul className={classes.facts}>
        {category && (
          <li>
            <Trans
              i18nKey="budget.dialog.categorySpent"
              values={{ category: category.name, amount: money(category.spent) }}
              components={bold}
            />
          </li>
        )}
        <li>
          {groupOwn != null ? (
            <Trans
              i18nKey="budget.dialog.fitsInNewGroup"
              values={{
                group: group.name,
                budget: money(groupOwn),
                others: money(others),
                fits: money(Math.max(0, groupOwn - others)),
              }}
              components={bold}
            />
          ) : (
            t('budget.dialog.onlyTotal', { group: group.name })
          )}
        </li>
      </ul>
    </ResponsiveDialog>
  );
}

/** The API's refusal in its words (the plan changed elsewhere meanwhile), or that it didn't go through. */
function SaveError({ error }: { error: Error | null }) {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <IssueText className={classes.issue}>
      {isNoRate(error)
        ? t('budget.dialog.noRateSave')
        : error instanceof BudgetRefused
          ? error.message
          : t('budget.dialog.saveError')}
    </IssueText>
  );
}

/**
 * Delete a month's plan (owner's review of PR #115): asks first, says what goes and what stays. After it the month is
 * not planned, and the page offers to start it again. The family's says it goes for everyone in it (I-045).
 */
export function DeletePlanDialog({
  month,
  opened,
  onClose,
}: {
  month: string;
  opened: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const scope = usePlanScope();
  const context = scope === 'family' ? 'family' : undefined;
  const remove = useDeletePlan(scope);
  const name = monthName(month);
  return (
    <ResponsiveDialog
      opened={opened}
      onClose={onClose}
      title={t('budget.deletePlan.title', { month: name, context })}
      size={400}
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            {t('budget.deletePlan.keep')}
          </Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            onClick={() => {
              // Not mutate's onSuccess: the month comes back not planned and this dialog is gone before it would run
              remove.mutateAsync(month).then(
                () => {
                  onClose();
                  notifications.show({
                    message: t('budget.deletePlan.done', { month: name, context }),
                  });
                },
                () => undefined,
              );
            }}
          >
            {t('budget.deletePlan.confirm')}
          </Button>
        </>
      }
    >
      <p className={classes.deleteText}>{t('budget.deletePlan.text', { month: name, context })}</p>
      {remove.isError && (
        <IssueText className={classes.issue}>{t('budget.deletePlan.error')}</IssueText>
      )}
    </ResponsiveDialog>
  );
}

/**
 * "Plan November" (I-044, final prototype; a sheet on the phone): starting a month empty asks first for its budget, what
 * you expect to earn (the family together, in the family's plan), empty, in the month's currency or another one. Start
 * is refused with a red line while it is missing.
 */
export function StartMonthDialog({
  data,
  opened,
  onClose,
}: {
  data: MonthBudgetData;
  opened: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const scope = usePlanScope();
  const context = scope === 'family' ? 'family' : undefined;
  const start = useStartMonth(scope);
  const rateToday = useTodayRate(data);
  const [text, setText] = useState('');
  const [currency, setCurrency] = useState(data.currency);
  const [tried, setTried] = useState(false);
  const value = parseBudget(text);
  const rate = rateToday(currency);
  const missing = value == null;
  const name = monthName(data.month);
  const submit = () => {
    // Enter saves too: once, also while the saved form is closing (B-049)
    if (start.isPending || !opened) return;
    setTried(true);
    if (value == null || rate == null) return;
    start.mutate(
      {
        month: data.month,
        copyLast: false,
        total: value,
        ...(currency === data.currency ? {} : { currency }),
      },
      { onSuccess: onClose },
    );
  };

  return (
    <ResponsiveDialog
      opened={opened}
      onClose={onClose}
      title={t('budget.empty.planTitle', { month: name, context })}
      footer={
        <div className={classes.dialogButtons}>
          <Button variant="quiet" onClick={onClose} className={classes.push}>
            {t('budget.empty.cancel')}
          </Button>
          <Button loading={start.isPending} onClick={submit}>
            {t('budget.empty.start', { month: name })}
          </Button>
        </div>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <BudgetAmount
          data={data}
          label={t('budget.dialog.totalLabel')}
          text={text}
          onText={setText}
          currency={currency}
          onCurrency={setCurrency}
          rate={rate}
          error={(tried && missing) || undefined}
          autoFocus
        />
        {tried && missing ? (
          <IssueText className={classes.issue}>
            {t('budget.dialog.totalMissing', { context })}
          </IssueText>
        ) : (
          <p className={classes.totalHint}>{t('budget.dialog.totalHint', { context })}</p>
        )}
      </form>
      {start.isError && <IssueText className={classes.issue}>{t('budget.empty.error')}</IssueText>}
      <ul className={classes.facts}>
        <li>{t('budget.empty.shared')}</li>
      </ul>
    </ResponsiveDialog>
  );
}
