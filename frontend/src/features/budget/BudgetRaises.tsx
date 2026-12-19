import { Trans, useTranslation } from 'react-i18next';
import { monthName } from './budget';
import toBudget from './ToBudget.module.css';
import type { Raise } from './toBudgetData';

/** "(2 990 ₴ → 3 890 ₴)": the budget now in grey and with the money in the income green; wraps as one piece. */
function Amounts({ raise }: { raise: Raise }) {
  return (
    <span className={toBudget.amounts}>
      <Trans
        i18nKey={raise.adds > 0 ? 'budget.toBudget.amounts' : 'budget.toBudget.amountsNow'}
        values={{ was: raise.money(raise.was), after: raise.money(raise.was + raise.adds) }}
        components={{
          num: <span className={toBudget.num} />,
          after: <b className={toBudget.num} />,
        }}
      />
    </span>
  );
}

/**
 * The label of *Add to December's budget* (I-049's income box, I-053's *Take out*): with one month planned, its amounts
 * in brackets after the words; with both, "Add to December's budgets" and each budget on a line of its own, *Yours* and
 * *The family's* (the owner's review of PR #148, 2026-12-14).
 */
export function RaisesLabel({
  month,
  mine,
  theirs,
}: {
  month: string;
  mine?: Raise;
  theirs?: Raise;
}) {
  const { t } = useTranslation();
  if (mine && theirs)
    return (
      <>
        {t('budget.toBudget.labelBoth', { month: monthName(month) })}
        <span className={toBudget.budgets} aria-live="polite">
          <span data-testid="raise-mine">
            {t('budget.toBudget.yours')} <Amounts raise={mine} />
          </span>
          <span data-testid="raise-family">
            {t('budget.toBudget.theFamilys')} <Amounts raise={theirs} />
          </span>
        </span>
      </>
    );
  const one = mine ?? theirs;
  return (
    <>
      {t('budget.toBudget.label', { month: monthName(month) })}{' '}
      {one && (
        <span aria-live="polite">
          <Amounts raise={one} />
        </span>
      )}
    </>
  );
}
