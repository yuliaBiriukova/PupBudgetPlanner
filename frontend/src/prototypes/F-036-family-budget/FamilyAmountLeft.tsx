import { useQuery } from '@tanstack/react-query';
import { AmountLeft as OwnAmountLeft } from '../../features/budget/BudgetLines';
import { monthBudgetQuery } from '../../features/budget/budgetApi';
import { leftFor, linesOf, moneyIn, type LeftFor } from '../../features/budget/budget';
import r from '../../features/budget/Reminder.module.css';
import { cx } from '../../shared/ui/cx';
import p from './FamilyAmountLeft.module.css';
import { familyMonthQuery, usePrototype } from './variant';

interface Props {
  categoryId: string | null;
  amount: number;
  date: string;
  adding: boolean;
}

/**
 * The quick-add form's "left" (F-033) with the family's plan (F-036, point 7): a Family category in both plans shows
 * both, yours and the family's; in one plan only, that one's. Variant 1: two lines with a bar each; variant 2: one line
 * with both figures and the family's bar; variant 3: a small table, now and after this one.
 */
export function AmountLeft(props: Props) {
  const { variant, familyIds } = usePrototype();
  const month = props.date.slice(0, 7);
  const family = useQuery(familyMonthQuery(month));
  const { categoryId } = props;
  if (!categoryId || !familyIds.has(categoryId) || !family.data?.planned)
    return <OwnAmountLeft {...props} />;
  return <Both {...props} categoryId={categoryId} variant={variant} />;
}

function Both({
  categoryId,
  amount,
  date,
  adding,
  variant,
}: Props & { categoryId: string; variant: 1 | 2 | 3 }) {
  const month = date.slice(0, 7);
  const own = useQuery(monthBudgetQuery(month));
  const family = useQuery(familyMonthQuery(month));
  const ownLeft = own.data ? leftFor(linesOf(own.data), categoryId) : null;
  // Only the category's own budget counts as "yours" here: a family category without one in your plan shows the family's
  const mine = ownLeft?.of === 'category' ? ownLeft : null;
  const theirs = family.data ? leftFor(linesOf(family.data), categoryId) : null;
  const money = moneyIn(family.data?.currency ?? 'UAH');
  const adds = adding ? Math.max(0, amount) : 0;
  const leftText = (left: number) => (left < 0 ? `${money(-left)} over` : `${money(left)} left`);
  if (!theirs) return null;
  const familyName =
    theirs.of === 'category'
      ? `${theirs.name} for the family`
      : theirs.of === 'group'
        ? `${theirs.name} for the family`
        : 'The family’s month';

  if (!mine || variant === 1)
    return (
      <div className={cx(r.leftLine, p.stack)} aria-live="polite" data-testid="amount-left">
        {mine && (
          <OneLine name={`${mine.name}, yours`} left={mine} adds={adds} leftText={leftText} />
        )}
        <OneLine name={familyName} left={theirs} adds={adds} leftText={leftText} />
      </div>
    );

  if (variant === 2)
    return (
      <div className={r.leftLine} aria-live="polite" data-testid="amount-left">
        <span>
          {mine.name}:{' '}
          <b data-over={mine.left - adds < 0 || undefined}>{leftText(mine.left - adds)}</b> of
          yours,{' '}
          <b data-over={theirs.left - adds < 0 || undefined}>{leftText(theirs.left - adds)}</b> of
          the family’s{adds > 0 ? ' after this one' : ''}
        </span>
        <AfterBar budget={theirs.budget} spent={theirs.budget - theirs.left} adding={adds} />
      </div>
    );

  return (
    <div className={cx(r.leftLine, p.table)} aria-live="polite" data-testid="amount-left">
      <span className={p.tableHead}>
        <span>{mine.name}</span>
        <span>Left now</span>
        <span>{adds > 0 ? 'After this' : ''}</span>
      </span>
      {[
        { label: 'Yours', left: mine },
        { label: 'Family', left: theirs },
      ].map((row) => (
        <span key={row.label} className={p.tableRow}>
          <span>{row.label}</span>
          <b data-over={row.left.left < 0 || undefined}>{money(row.left.left)}</b>
          <b data-over={row.left.left - adds < 0 || undefined}>
            {adds > 0 ? money(row.left.left - adds) : ''}
          </b>
        </span>
      ))}
    </div>
  );
}

function OneLine({
  name,
  left,
  adds,
  leftText,
}: {
  name: string;
  left: LeftFor;
  adds: number;
  leftText: (left: number) => string;
}) {
  const after = left.left - adds;
  return (
    <span className={p.one}>
      <span>
        {name}: <b data-over={left.left < 0 || undefined}>{leftText(left.left)}</b>
        {adds > 0 && (
          <>
            , <b data-over={after < 0 || undefined}>{leftText(after)}</b> after this one
          </>
        )}
      </span>
      <AfterBar budget={left.budget} spent={left.budget - left.left} adding={adds} />
    </span>
  );
}

/** The app's bar under the line (BudgetLines' AfterBar): spent, and what this one adds in the accent. */
function AfterBar({ budget, spent, adding }: { budget: number; spent: number; adding: number }) {
  const share = (value: number) =>
    `${String(Math.max(0, Math.min(100, Math.round((value / budget) * 1000) / 10)))}%`;
  return (
    <span
      className={r.afterBar}
      data-over={spent + adding > budget || undefined}
      data-over-now={spent > budget || undefined}
      aria-hidden
    >
      <span style={{ width: share(spent) }} />
      {adding > 0 && <span className={r.afterAdd} style={{ width: share(adding) }} />}
    </span>
  );
}
