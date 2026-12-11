import { UnstyledButton } from '@mantine/core';
import { IconEye } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import w from '../family/Whose.module.css';
import { listOf } from '../family/privacy';
import { ME, useWhose } from '../family/whose';
import { cx } from '../../shared/ui/cx';
import { moneyIn } from './budget';
import type { FamilyBudgetPerson, FamilyMonthData } from './budgetApi';
import classes from './Budget.module.css';
import { Bar } from './parts';
import f from './FamilyBudget.module.css';

/**
 * Over the Budget page in the Family lens (F-036): the plan is the family's and anyone in it can change it; whose money
 * isn't counted because it's private (Q-017 point 3); and Back to mine.
 */
export function FamilyBand({ family }: { family: FamilyMonthData | undefined }) {
  const { t, i18n } = useTranslation();
  const { setWho } = useWhose();
  const keeping = (family?.people ?? []).filter((person) =>
    family?.privateMoneyOf.includes(person.id),
  );
  const names = keeping.map((person) =>
    person.isYou ? t('budget.family.yours') : t('whose.theirs', { name: person.name }),
  );
  return (
    <p className={w.whoseLine} data-testid="family-budget-band">
      <IconEye size={16} stroke={1.7} aria-hidden className={w.whoseIcon} />
      <span className={w.whoseText}>
        <strong>{t('budget.family.plan')}</strong> {t('budget.family.anyone')}
        {names.length > 0 && (
          <> {t('budget.family.private', { names: listOf(names, i18n.language) })}</>
        )}
      </span>
      <UnstyledButton
        className={w.backToMine}
        onClick={() => {
          setWho(ME);
        }}
      >
        {t('whose.backToMine')}
      </UnstyledButton>
    </p>
  );
}

/** Each person's shade: you in the text colour, the others lighter, in the order of the family's people. */
const shadeOf = (index: number) => Math.min(index, 3);

/**
 * A line's bar split by who spent it (F-036): each person's part in their shade, red shades when the line is over.
 * Without a budget, the app's dashed bar.
 */
export function SplitBar({
  spent,
  budget,
  split,
  thick,
}: {
  spent: number;
  budget: number | null;
  split: readonly number[];
  thick?: boolean;
}) {
  if (budget == null || budget <= 0) return <Bar spent={spent} budget={budget} thick={thick} />;
  const scale = Math.max(budget, spent);
  return (
    <span
      className={f.split}
      data-thick={thick ? true : undefined}
      data-over={spent > budget || undefined}
      data-testid="budget-bar"
      aria-hidden
    >
      {split.map((amount, index) =>
        amount > 0 ? (
          <span
            // One part per person, in the people's order
            key={`part-${String(index)}`}
            data-shade={shadeOf(index)}
            style={{ width: `${String(Math.round((amount / scale) * 1000) / 10)}%` }}
          />
        ) : null,
      )}
    </span>
  );
}

/** Who spent a line's money, under "… of …": "You 2 140 ₴  Andriy 7 720 ₴", each with the bar's shade. */
export function WhoseParts({
  split,
  people,
  currency,
}: {
  split: readonly number[];
  people: readonly FamilyBudgetPerson[];
  currency: string;
}) {
  const money = moneyIn(currency);
  return (
    <span className={f.whose}>
      {people.map((person, index) =>
        (split[index] ?? 0) > 0 ? (
          <span key={person.id}>
            <i data-shade={shadeOf(index)} aria-hidden />
            <PersonName person={person} /> {money(split[index] ?? 0)}
          </span>
        ) : null,
      )}
    </span>
  );
}

function PersonName({ person }: { person: FamilyBudgetPerson }) {
  const { t } = useTranslation();
  return <>{person.isYou ? t('budget.family.you') : person.name}</>;
}

/** The left column's panel (F-036): the month's family spending by person, with the bar's shades. */
export function WhoSpent({ family }: { family: FamilyMonthData }) {
  const { t } = useTranslation();
  // In the total's currency when it is kept in another one (I-042)
  const money = moneyIn(family.month.totalCurrency ?? family.month.currency);
  const total = family.totalSplit.reduce((sum, amount) => sum + amount, 0);
  return (
    <section className={f.panel} aria-labelledby="who-spent">
      <h2 id="who-spent" className={f.panelTitle}>
        {t('budget.family.whoSpent')}
      </h2>
      {total > 0 ? (
        <SplitBar spent={total} budget={total} split={family.totalSplit} thick />
      ) : (
        <Bar spent={0} budget={null} thick />
      )}
      <dl className={f.people}>
        {family.people.map((person, index) => (
          <div key={person.id}>
            <dt>
              <i data-shade={shadeOf(index)} aria-hidden />
              <PersonName person={person} />
              {person.hasLeft && <span className={classes.dim}> {t('budget.family.left')}</span>}
            </dt>
            <dd className={cx(classes.num)}>{money(family.totalSplit[index] ?? 0)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
