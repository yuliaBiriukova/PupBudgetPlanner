import { Checkbox } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { cx } from '../../shared/ui/cx';
import { monthName } from './budget';
import toBudget from './ToBudget.module.css';
import classes from './NotCounted.module.css';

/**
 * *Don't count in December's budget* on the expense form (I-053, the final prototype): a check box right under the
 * amount, above the budget's line, which goes away while it is ticked. Ticked, it says nothing more (owner,
 * 2026-12-14). It takes only its line's height, so the gaps above and under it are the form's own. Off on every new
 * expense; the form shows it only while the month is planned.
 */
export function NotCountedBox({
  month,
  on,
  onChange,
}: {
  /** `YYYY-MM`: the expense's month. */
  month: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const { t } = useTranslation();
  return (
    <Checkbox
      className={cx(toBudget.box, classes.box)}
      label={t('budget.notCounted.label', { month: monthName(month) })}
      checked={on}
      onChange={(event) => {
        onChange(event.currentTarget.checked);
      }}
      data-testid="not-counted"
    />
  );
}
