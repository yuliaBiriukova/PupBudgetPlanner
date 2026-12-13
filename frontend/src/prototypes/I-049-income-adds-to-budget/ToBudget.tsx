import { Checkbox, SegmentedControl, UnstyledButton } from '@mantine/core';
import { IconCheck, IconPlus } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { monthName, moneyIn } from '../../features/budget/budget';
import { monthBudgetQuery } from '../../features/budget/budgetApi';
import { cx } from '../../shared/ui/cx';
import pills from '../../shared/ui/Pills.module.css';
import form from '../../features/transactions/TransactionForm.module.css';
import {
  addedIn,
  BASE,
  inBudgetCurrency,
  sumOf,
  useIncomes,
  formVariant,
  useVariant,
  type Whose,
} from './added';
import s from './ToBudget.module.css';

/** The form's choice: off every time (owner, Q 3); *Mine* first when the family's month is planned too. */
export interface ToBudgetValue {
  on: boolean;
  whose: Whose;
}

/** The day as the form's lines say it: "10 December". */
const dayName = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });

interface ToBudgetProps {
  /** Which place of the form asks: the option shows in its variant's place only. */
  slot: 1 | 2 | 3;
  /** The amount typed, in the account's currency; 0 while empty. */
  amount: number;
  currency: string;
  date: string;
  value: ToBudgetValue;
  onChange: (value: ToBudgetValue) => void;
  /** The income changed: its earlier raise isn't counted twice. */
  editingId?: string;
}

/**
 * *Add to December's budget* (I-049) on the income form, shown only while the transaction's month is planned (Q 4).
 * Variant 1 under the amount, variant 2 the form's last line, variant 3 a pill by the categories with a small receipt.
 */
export function ToBudget({
  slot,
  amount,
  currency,
  date,
  value,
  onChange,
  editingId,
}: ToBudgetProps) {
  const variant = formVariant(useVariant());
  const month = date.slice(0, 7);
  const { data } = useQuery(monthBudgetQuery(month));
  const { incomes, familyPlanned } = useIncomes();
  if (slot !== variant || !data?.planned) return null;

  const money = moneyIn('UAH');
  const name = monthName(month);
  const whose: Whose = familyPlanned ? value.whose : 'Mine';
  const before = addedIn(incomes, month, whose).filter((income) => income.id !== editingId);
  const planned = BASE[whose];
  const was = planned + sumOf(before);
  const adds = inBudgetCurrency(Math.max(0, amount), currency);
  const after = was + adds;
  const converted = currency !== 'UAH' && adds > 0;
  const budgetName = whose === 'Family' ? `the family's ${name} budget` : `${name}'s budget`;
  const set = (next: Partial<ToBudgetValue>) => {
    onChange({ ...value, ...next });
  };

  const choice = value.on && familyPlanned && (
    <SegmentedControl
      aria-label="Whose budget"
      size="xs"
      className={s.whose}
      value={value.whose}
      onChange={(next) => {
        set({ whose: next === 'Family' ? 'Family' : 'Mine' });
      }}
      data={[
        { value: 'Mine', label: 'Mine' },
        { value: 'Family', label: 'Family' },
      ]}
    />
  );
  const rate = converted && (
    <span className={s.rate}>
      ≈ {money(adds)} at the NBU rate of {dayName(date)}
    </span>
  );

  if (variant === 1)
    return (
      <div className={s.option} data-testid="to-budget">
        {/* The amounts in brackets beside the label (owner, 2026-12-13): the budget now, and with this income */}
        <Checkbox
          label={
            <>
              Add to {name}&apos;s budget{' '}
              <span className={s.amounts} aria-live="polite">
                (<span className={s.num}>{money(was)}</span>
                {adds > 0 && (
                  <>
                    {' '}
                    → <b className={s.num}>{money(after)}</b>
                  </>
                )}
                )
              </span>
            </>
          }
          checked={value.on}
          onChange={(event) => {
            set({ on: event.currentTarget.checked });
          }}
        />
        {choice}
        {value.on && rate && <p className={s.change}>{rate}</p>}
      </div>
    );

  if (variant === 2)
    return (
      <div className={s.last} data-testid="to-budget">
        <Checkbox
          label={
            adds > 0 ? `Add ${money(adds)} to ${budgetName}` : `Add this income to ${budgetName}`
          }
          description={
            value.on
              ? `${adds > 0 ? `Makes it ${money(after)}. ` : ''}Change or delete this income and the budget follows.`
              : `For money you didn't plan on: a gift, a bonus. The budget is ${money(was)} now.`
          }
          checked={value.on}
          onChange={(event) => {
            set({ on: event.currentTarget.checked });
          }}
          classNames={{ description: s.description }}
        />
        {choice}
      </div>
    );

  // Variant 3: a pill by the categories, and the budget's sum as a small receipt
  return (
    <div className={form.block} data-testid="to-budget">
      <div className={form.blockHead}>
        <span className={form.label}>{name}&apos;s budget</span>
      </div>
      <div className={s.pillRow}>
        <UnstyledButton
          className={cx(pills.pill, s.pill)}
          aria-pressed={value.on}
          onClick={() => {
            set({ on: !value.on });
          }}
        >
          {value.on ? (
            <IconCheck size={16} stroke={1.7} aria-hidden />
          ) : (
            <IconPlus size={16} stroke={1.7} aria-hidden />
          )}
          {value.on ? 'Added to the budget' : 'Add to the budget'}
        </UnstyledButton>
        {choice}
      </div>
      {value.on && (
        <dl className={s.receipt} aria-live="polite">
          <div>
            <dt>{whose === 'Family' ? 'The family planned' : 'You planned'}</dt>
            <dd className={s.num}>{money(planned)}</dd>
          </div>
          {before.length > 0 && (
            <div>
              <dt>
                Added before (
                {before.length === 1 ? before[0]?.category : `${String(before.length)} incomes`})
              </dt>
              <dd className={s.num}>+ {money(sumOf(before))}</dd>
            </div>
          )}
          <div>
            <dt>This income{converted ? ` (≈ at the NBU rate of ${dayName(date)})` : ''}</dt>
            <dd className={cx(s.num, s.plus)}>{adds > 0 ? `+ ${money(adds)}` : '+ …'}</dd>
          </div>
          <div className={s.total}>
            <dt>{whose === 'Family' ? `The family's ${name} budget` : `${name}'s budget`}</dt>
            <dd className={s.num}>{money(after)}</dd>
          </div>
        </dl>
      )}
    </div>
  );
}
