import { UnstyledButton } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconChevronDown } from '@tabler/icons-react';
import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '../../shared/format/date';
import { formatMoney } from '../../shared/format/money';
import { cx } from '../../shared/ui/cx';
import { monthName } from '../budget/budget';
import { NotCountedBox } from '../budget/NotCountedBox';
import classes from './Jars.module.css';
import { useChangeJarMove, type Jar, type JarHistoryLine } from './jarsApi';

/**
 * One line of a jar's history: what happened, its day and the money. Money you put in opens with a tap (B-045, the final
 * prototype) to say whether it counts in its month's budget; left out, the line says so. In a family jar the others'
 * money is theirs to change, so their lines only say it.
 */
export function JarHistoryRow({
  jar,
  line,
  text,
  who,
}: {
  jar: Jar;
  line: JarHistoryLine;
  /** The line in words, without whether it is counted. */
  text: string;
  /** Whose it is, before the words (a family jar). */
  who?: ReactNode;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const change = useChangeJarMove();
  const optionId = useId();
  // What was asked for, from the tap until the jar comes back with it
  const [asked, setAsked] = useState<boolean>();
  const notCounted = asked ?? line.notCounted;
  const month = line.date.slice(0, 7);
  const yours = jar.family?.people.find((person) => person.isYou)?.id;
  const opens =
    line.kind === 'PutIn' && !jar.isTaxReserve && (!jar.family || line.personId === yours);

  const words = (
    <>
      <span className={cx(classes.rowMain, who !== undefined && classes.rowWho)}>
        {who}
        <span>
          {notCounted
            ? t('jars.history.notCounted', { line: text, month: monthName(month) })
            : text}
          <span className={classes.rowDate}>{formatDate(line.date)}</span>
        </span>
      </span>
      <span className={cx(classes.num, line.amount > 0 ? classes.in : undefined)}>
        {line.amount > 0 ? '+' : '−'}
        {formatMoney(Math.abs(line.amount), jar.currency)}
      </span>
    </>
  );
  if (!opens)
    return (
      <li className={classes.row}>
        {words}
        <span className={classes.rowSlot} />
      </li>
    );

  return (
    <li className={classes.rowOpens}>
      <UnstyledButton
        className={classes.rowButton}
        aria-expanded={open}
        aria-controls={optionId}
        onClick={() => {
          setOpen(!open);
        }}
      >
        {words}
        <IconChevronDown size={20} stroke={1.7} className={classes.rowChevron} aria-hidden />
      </UnstyledButton>
      <div id={optionId} className={classes.rowOption} hidden={!open}>
        <NotCountedBox
          tall
          month={month}
          on={notCounted}
          onChange={(on) => {
            // One at a time: a second tap waits for the first one's answer
            if (asked !== undefined) return;
            setAsked(on);
            change.mutate(
              { jarId: jar.id, moveId: line.id, notCounted: on },
              {
                onSettled: () => {
                  setAsked(undefined);
                },
                onError: () => {
                  notifications.show({ color: 'red', message: t('jars.history.error') });
                },
              },
            );
          }}
        />
      </div>
    </li>
  );
}
