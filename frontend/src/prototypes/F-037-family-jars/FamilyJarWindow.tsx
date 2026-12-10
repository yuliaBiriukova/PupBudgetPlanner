import { Button, SegmentedControl, UnstyledButton } from '@mantine/core';
import { IconChevronDown, IconHistory, IconMinus, IconPencil, IconPlus } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { initialOf } from '../../features/family/whose';
import w from '../../features/family/Whose.module.css';
import { JarIcon } from '../../features/jars/JarParts';
import { jarStyle, perMonth, reached } from '../../features/jars/jars';
import { jarsQuery, type Jar } from '../../features/jars/jarsApi';
import classes from '../../features/jars/Jars.module.css';
import { monthYear, useGoalText } from '../../features/jars/jarTexts';
import { formatDate } from '../../shared/format/date';
import { formatMoney } from '../../shared/format/money';
import { cx } from '../../shared/ui/cx';
import { ResponsiveDialog } from '../../shared/ui/ResponsiveDialog';
import {
  ANDRIY,
  partsOf,
  type FamilyJarInfo,
  type FamilyLine,
  type PersonKey,
} from './familyJarsData';
import f from './FamilyJars.module.css';
import { useVariant } from './variant';

const nameOf = (who: PersonKey) => (who === 'you' ? 'You' : ANDRIY);

/** A person's initial in the app's grey circle (F-023). */
export function PersonInitial({ who }: { who: PersonKey }) {
  return (
    <span className={w.initial} data-size="sm" aria-hidden="true">
      {initialOf(who === 'you' ? 'Olena' : ANDRIY)}
    </span>
  );
}

/** One history line in words: who did it, and from which account unless it is Hidden from you. */
function lineText(line: FamilyLine, jarName: string): string {
  const who = nameOf(line.who);
  switch (line.kind) {
    case 'Started':
      return `${who} started the jar`;
    case 'Shared':
      return `${who} shared ${jarName} with the family`;
    case 'TakeOut':
      return line.account ? `${who} took out to ${line.account}` : `${who} took out`;
    default:
      return line.account ? `${who} put in from ${line.account}` : `${who} put in`;
  }
}

/**
 * A family jar opened (F-034's window with what a family jar adds): saved together, a bar split by who put it in, each
 * member's part, where the money lies (a Hidden account unnamed) and the history with who did what. Take out offers
 * only your own part.
 */
export function FamilyJarWindow({
  jarId,
  info,
  onClose,
  onMove,
  onEdit,
}: {
  jarId: string | undefined;
  info: FamilyJarInfo | undefined;
  onClose: () => void;
  onMove: (jar: Jar, kind: 'in' | 'out') => void;
  onEdit: (jar: Jar) => void;
}) {
  const { t } = useTranslation();
  const variant = useVariant();
  const goalText = useGoalText();
  const jars = useQuery(jarsQuery);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [person, setPerson] = useState<'all' | PersonKey>('all');
  const listId = useId();
  const jar = jars.data?.find((item) => item.id === jarId);
  if (!jar || !info) return null;
  const parts = partsOf(info);
  const money = (amount: number) => formatMoney(amount, jar.currency);
  const pace = perMonth(jar, jar.saved);
  const done = reached(jar, jar.saved);
  const shareOf = (amount: number) => `${String(Math.round((amount / jar.saved) * 100))}%`;
  const people: PersonKey[] = ['you', 'andriy'];
  const shown = (who: PersonKey) => person === 'all' || person === who;
  const history = info.history.filter((line) => shown(line.who));

  const where = (
    <section>
      <h3 className={classes.subhead}>{t('jars.window.where')}</h3>
      <ul className={classes.rows}>
        {people.filter(shown).flatMap((who) =>
          info.parts[who].map((place, index) => (
            <li key={`${who}-${String(index)}`} className={classes.row}>
              <span className={cx(classes.rowMain, f.rowWho)}>
                <PersonInitial who={who} />
                <span>
                  {who === 'you'
                    ? place.account
                    : place.account
                      ? `${place.account}, ${ANDRIY}’s`
                      : `A hidden account of ${ANDRIY}’s`}
                </span>
              </span>
              <span className={classes.num}>{money(place.amount)}</span>
            </li>
          )),
        )}
      </ul>
    </section>
  );

  const historyRows = (
    <ul id={listId} className={classes.rows} hidden={variant !== 2 && !historyOpen}>
      {history.map((line) => (
        <li key={line.id} className={classes.row}>
          <span className={cx(classes.rowMain, f.rowWho)}>
            <PersonInitial who={line.who} />
            <span>
              {lineText(line, jar.name)}
              <span className={classes.rowDate}>{formatDate(line.date)}</span>
            </span>
          </span>
          {line.amount !== 0 && (
            <span className={cx(classes.num, line.amount > 0 ? classes.in : undefined)}>
              {line.amount > 0 ? '+' : '−'}
              {money(Math.abs(line.amount))}
            </span>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <ResponsiveDialog
      opened={jarId !== undefined}
      onClose={onClose}
      title={jar.name}
      heading={
        <span className={classes.dialogHeading}>
          <JarIcon jar={jar} />
          <span className={classes.dialogName}>{jar.name}</span>
        </span>
      }
      actions={
        <UnstyledButton
          className={classes.iconButton}
          aria-label={t('jars.window.edit', { name: jar.name })}
          onClick={() => {
            onEdit(jar);
          }}
        >
          <IconPencil size={20} stroke={1.7} />
        </UnstyledButton>
      }
      footer={
        <div className={classes.footer}>
          <Button
            variant="quiet"
            leftSection={<IconMinus size={20} stroke={1.7} />}
            onClick={() => {
              onMove(jar, 'out');
            }}
          >
            {t('jars.window.takeOut')}
          </Button>
          <Button
            leftSection={<IconPlus size={20} stroke={1.7} />}
            onClick={() => {
              onMove(jar, 'in');
            }}
          >
            {t('jars.window.putIn')}
          </Button>
        </div>
      }
    >
      <div className={classes.dialogBody} style={jarStyle(jar.color)}>
        <div>
          {variant === 3 ? (
            <>
              <p className={classes.label}>Your part</p>
              <p className={cx(classes.hero, classes.num)}>{money(parts.you)}</p>
              <p className={f.yourPart}>
                Of <span className={classes.num}>{money(jar.saved)}</span> saved together
              </p>
            </>
          ) : (
            <>
              <p className={classes.label}>Saved together</p>
              <p className={cx(classes.hero, classes.num)}>{money(jar.saved)}</p>
            </>
          )}
          <div className={f.split} style={{ marginTop: variant === 3 ? 12 : 0 }} aria-hidden>
            <span
              className={f.splitYou}
              style={{ width: `${((jar.goal ? parts.you / jar.goal : 0) * 100).toFixed(2)}%` }}
            />
            <span
              className={f.splitOther}
              style={{
                width: `${((jar.goal ? parts.andriy / jar.goal : 0) * 100).toFixed(2)}%`,
              }}
            />
          </div>
          <p className={classes.goalLine}>
            <span>{goalText(jar)}</span>
            {jar.goal !== null && !done && (
              <span className={classes.num}>
                {t('jars.window.toGo', { amount: money(jar.goal - jar.saved) })}
              </span>
            )}
          </p>
          {pace !== null && jar.by !== null && (
            <p className={classes.pace}>
              Together, save {money(pace)} a month to make it by {monthYear(jar.by)}
            </p>
          )}
          {info.yourPlan !== null && (
            <p className={classes.pace}>
              Your plan for December: {money(info.yourPlan)}, set aside{' '}
              {money(jar.setAsideThisMonth)}
            </p>
          )}
          {jar.note && <p className={classes.note}>{jar.note}</p>}
        </div>

        {variant === 2 ? (
          <SegmentedControl
            aria-label="Whose money"
            fullWidth
            value={person}
            onChange={(value) => {
              setPerson(value === 'you' ? 'you' : value === 'andriy' ? 'andriy' : 'all');
            }}
            data={[
              { value: 'all', label: 'Everyone' },
              { value: 'you', label: 'You' },
              { value: 'andriy', label: ANDRIY },
            ]}
          />
        ) : null}
        {variant === 2 && person !== 'all' && (
          <p className={f.yourPart} style={{ marginTop: -8 }}>
            {person === 'you' ? 'Your part' : `${ANDRIY}’s part`}:{' '}
            <span className={classes.num}>{money(parts[person])}</span>, {shareOf(parts[person])} of
            the jar
          </p>
        )}
        {variant === 2 ? null : (
          <section>
            <h3 className={classes.subhead}>Who put in what</h3>
            <ul className={f.who}>
              {people.map((who) => (
                <li key={who}>
                  <span
                    className={cx(f.swatch, who === 'you' ? f.splitYou : f.splitOther)}
                    aria-hidden
                  />
                  <span>{nameOf(who)}</span>
                  <span className={f.share}>{shareOf(parts[who])}</span>
                  <span className={classes.num}>{money(parts[who])}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {where}

        <section>
          {variant === 2 ? (
            <h3 className={classes.subhead}>{t('jars.window.history')}</h3>
          ) : (
            <h3 className={classes.foldHeading}>
              <UnstyledButton
                className={classes.fold}
                aria-expanded={historyOpen}
                aria-controls={listId}
                onClick={() => {
                  setHistoryOpen(!historyOpen);
                }}
              >
                <IconHistory size={20} stroke={1.7} aria-hidden />
                <span className={classes.foldTitle}>{t('jars.window.history')}</span>
                <span className={classes.foldCount}>{info.history.length}</span>
                <IconChevronDown
                  size={20}
                  stroke={1.7}
                  className={classes.foldChevron}
                  aria-hidden
                />
              </UnstyledButton>
            </h3>
          )}
          {historyRows}
        </section>

        <p className={f.onlyYours}>
          You can take out only your {money(parts.you)}: {ANDRIY}’s part stays on his accounts, and
          only he can free it.
        </p>
      </div>
    </ResponsiveDialog>
  );
}
