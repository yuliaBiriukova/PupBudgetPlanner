import { Popover, UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';
import { monthName, moneyIn } from '../../features/budget/budget';
import { useTransactionForm } from '../../features/transactions/transactionForm';
import tx from '../../features/transactions/TransactionsPage.module.css';
import { cx } from '../../shared/ui/cx';
import { useAdded } from './added';
import s from './BudgetMade.module.css';

const money = moneyIn('UAH');

const dayOf = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/**
 * Variant 1: a line under the slip's figures that does the sum, in the description's words: "December's budget 52 000 ₴
 * (50 000 ₴ + 2 000 ₴ added from income)". Nothing while no income was added.
 */
export function MadeLine({ month }: { month: string }) {
  const { added, planned, sum } = useAdded(month);
  if (added.length === 0) return null;
  return (
    <p className={cx(tx.caption, s.made)} data-testid="budget-made">
      {monthName(month)}&apos;s budget <b>{money(planned + sum)}</b> ({money(planned)} +{' '}
      {money(sum)} added from income)
    </p>
  );
}

/**
 * Variant 2: the income line under the bar says it, since the budget is what you expect to earn (I-044): "Income so far:
 * 47 000 ₴ of 52 000 ₴. 2 000 ₴ of it added to the 50 000 ₴ you planned."
 */
export function IncomeMade({ month, income }: { month: string; income: number }) {
  const { added, planned, sum } = useAdded(month);
  const past = month < new Date().toISOString().slice(0, 7);
  return (
    <>
      {past ? 'Income:' : 'Income so far:'} <b>{money(income)}</b> of <b>{money(planned + sum)}</b>
      {added.length > 0 && (
        <span className={s.madeAfter} data-testid="budget-made">
          . {money(sum)} of it added to the {money(planned)} you planned.
        </span>
      )}
    </>
  );
}

/**
 * Variant 3: the budget's figure in "Left of 52 000 ₴" is underlined with dots and opens its sum: what was planned, each
 * income added (a row opens its form, to change it or take it off) and the budget. As the I-051 key's hints.
 */
export function MadeSum({ month, children }: { month: string; children: ReactNode }) {
  const { whose, added, planned, sum } = useAdded(month);
  const form = useTransactionForm();
  const [opened, setOpened] = useState(false);
  if (added.length === 0) return <>{children}</>;
  return (
    <Popover
      opened={opened}
      onChange={setOpened}
      position="bottom-start"
      withArrow
      width={320}
      classNames={{ dropdown: s.sumBox, arrow: s.sumArrow }}
    >
      <Popover.Target>
        <UnstyledButton
          className={s.sumButton}
          aria-expanded={opened}
          aria-label={`How the budget of ${money(planned + sum)} is made`}
          onClick={() => {
            setOpened((open) => !open);
          }}
          data-testid="budget-made"
        >
          {children}
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown>
        <p className={s.sumTitle}>
          How {whose === 'Family' ? `the family's ${monthName(month)}` : `${monthName(month)}'s`}{' '}
          budget is made
        </p>
        <dl className={s.sum}>
          <div>
            <dt>{whose === 'Family' ? 'Planned' : 'You planned'}</dt>
            <dd>{money(planned)}</dd>
          </div>
          {added.map((income) => (
            <div key={income.id}>
              <dt>
                <UnstyledButton
                  className={s.incomeRow}
                  onClick={() => {
                    setOpened(false);
                    form.edit(income.transaction);
                  }}
                >
                  <span>
                    {income.category}
                    {income.note ? `, ${income.note}` : ''}
                    <small>
                      {dayOf(income.date)}
                      {income.original
                        ? `, ${moneyIn(income.original.currency)(income.original.amount)} at the NBU rate`
                        : ''}
                    </small>
                  </span>
                  <IconChevronRight size={16} stroke={1.7} aria-hidden />
                </UnstyledButton>
              </dt>
              <dd className={s.plus}>+ {money(income.amount)}</dd>
            </div>
          ))}
          <div className={s.sumTotal}>
            <dt>Budget</dt>
            <dd>{money(planned + sum)}</dd>
          </div>
        </dl>
        <p className={s.sumNote}>
          An income added changes the budget when it is changed, and comes off when it is deleted.
        </p>
      </Popover.Dropdown>
    </Popover>
  );
}
