import { useTranslation } from 'react-i18next';
import { formatMoney } from '../../shared/format/money';
import { cx } from '../../shared/ui/cx';
import { initialOf } from '../family/whose';
import w from '../family/Whose.module.css';
import { othersIn } from './jars';
import { useOthersNames, useWho } from './familyJarTexts';
import type { Jar, JarFamily, JarPerson } from './jarsApi';
import classes from './Jars.module.css';

/** A person's initial in the app's grey circle (F-023), or several overlapping. */
export function Initials({ names }: { names: readonly string[] }) {
  if (names.length === 1)
    return (
      <span className={w.initial} data-size="sm" aria-hidden="true">
        {initialOf(names[0] ?? '')}
      </span>
    );
  return (
    <span className={w.stack} data-size="sm" aria-hidden="true">
      {names.slice(0, 3).map((name, index) => (
        <span key={`${name}-${String(index)}`} className={w.initial} data-size="sm">
          {initialOf(name)}
        </span>
      ))}
    </span>
  );
}

/** Under a family jar on the shelf (F-037): the others' initials and "With Andriy". */
export function FamilyWith({ jar }: { jar: Jar }) {
  const { t } = useTranslation();
  const names = useOthersNames();
  const others = othersIn(jar);
  if (others.length === 0) return null;
  return (
    <span className={classes.with}>
      <Initials names={others.map((person) => person.name)} />
      {t('jars.family.with', { names: names(jar) })}
    </span>
  );
}

const shareOf = (part: number, whole: number) =>
  whole > 0 ? `${String(Math.round((part / whole) * 100))}%` : '0%';

/** The window's bar split by who put the money in (you first), over the goal, or over what is saved without one. */
export function FamilySplit({ jar, family }: { jar: Jar; family: JarFamily }) {
  const whole = jar.goal ?? jar.saved;
  const width = (amount: number) =>
    `${(whole > 0 ? Math.min(1, amount / whole) * 100 : 0).toFixed(2)}%`;
  return (
    <div className={classes.split} aria-hidden>
      {family.people.map((person) => (
        <span
          key={person.id}
          className={person.isYou ? classes.splitYou : classes.splitOther}
          style={{ width: width(person.saved) }}
        />
      ))}
    </div>
  );
}

/** Who put in what: each one's colour, name, share of the jar and amount. */
export function FamilyWhoPut({ jar, family }: { jar: Jar; family: JarFamily }) {
  const { t } = useTranslation();
  const who = useWho(family);
  return (
    <section>
      <h3 className={classes.subhead}>{t('jars.family.whoPut')}</h3>
      <ul className={classes.who}>
        {family.people.map((person) => (
          <li key={person.id}>
            <span
              className={cx(
                classes.whoSwatch,
                person.isYou ? classes.splitYou : classes.splitOther,
              )}
              aria-hidden
            />
            <span>{who(person.id).name}</span>
            <span className={classes.share}>{shareOf(person.saved, jar.saved)}</span>
            <span className={classes.num}>{formatMoney(person.saved, jar.currency)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Where a family jar's money lies: your accounts named, another's as "Salary card, Andriy's", a Hidden one unnamed. */
export function FamilyWhere({ jar, family }: { jar: Jar; family: JarFamily }) {
  const { t } = useTranslation();
  const place = (person: JarPerson, accountName: string | null) =>
    person.isYou
      ? (accountName ?? '')
      : accountName
        ? t('jars.family.otherPlace', { account: accountName, name: person.name })
        : t('jars.family.hiddenPlace', { name: person.name });
  const rows = family.people.flatMap((person) =>
    person.places.map((item, index) => ({ person, item, key: `${person.id}-${String(index)}` })),
  );
  if (rows.length === 0) return null;
  return (
    <section>
      <h3 className={classes.subhead}>{t('jars.window.where')}</h3>
      <ul className={classes.rows}>
        {rows.map(({ person, item, key }) => (
          <li key={key} className={classes.row}>
            <span className={cx(classes.rowMain, classes.rowWho)}>
              <Initials names={[person.name]} />
              <span>{place(person, item.accountName)}</span>
            </span>
            <span className={classes.num}>{formatMoney(item.amount, jar.currency)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
