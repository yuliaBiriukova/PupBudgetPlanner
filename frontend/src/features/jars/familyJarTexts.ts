import { useTranslation } from 'react-i18next';
import { formatMoney } from '../../shared/format/money';
import { listOf } from '../family/privacy';
import { othersIn } from './jars';
import type { Jar, JarFamily, JarHistoryLine } from './jarsApi';
import { monthLong } from './jarTexts';
import { monthName } from '../budget/budget';

/** The others' names in words: "Andriy", "Andriy and Iryna". */
export function useOthersNames() {
  const { i18n } = useTranslation();
  return (jar: Pick<Jar, 'family'>) =>
    listOf(
      othersIn(jar).map((person) => person.name),
      i18n.language,
    );
}

/** Each one's name: You for you, the member's name, "Someone" for a person no longer in the jar's list. */
export function useWho(family: JarFamily) {
  const { t } = useTranslation();
  return (personId: string) => {
    const person = family.people.find((item) => item.id === personId);
    if (!person) return { name: t('jars.family.someone'), initial: '' };
    return { name: person.isYou ? t('jars.family.you') : person.name, initial: person.name };
  };
}

/** A family jar's history line: who did it, and from which account unless it is Hidden from you. */
export function useFamilyHistoryText(family: JarFamily) {
  const { t } = useTranslation();
  const who = useWho(family);
  return (line: JarHistoryLine, jar: Jar) => {
    const name = who(line.personId).name;
    switch (line.kind) {
      case 'PutIn':
        if (line.accountName === null) return t('jars.familyHistory.putInHidden', { who: name });
        return line.accountCurrency === jar.currency
          ? t('jars.familyHistory.putIn', { who: name, account: line.accountName })
          : t('jars.familyHistory.putInConverted', {
              who: name,
              account: line.accountName,
              amount: formatMoney(line.accountAmount, line.accountCurrency),
            });
      case 'TakeOut':
        // I-053: money taken out to spend says it raised the family's month's budget
        if (line.month)
          return line.accountName === null
            ? t('jars.familyHistory.takeOutHiddenToBudget', {
                who: name,
                month: monthName(line.month),
              })
            : t('jars.familyHistory.takeOutToBudget', {
                who: name,
                account: line.accountName,
                month: monthName(line.month),
              });
        return line.accountName === null
          ? t('jars.familyHistory.takeOutHidden', { who: name })
          : t('jars.familyHistory.takeOut', { who: name, account: line.accountName });
      case 'MovedOut':
        return t('jars.familyHistory.movedOut', { who: name, jar: line.otherJarName ?? '' });
      case 'MovedIn':
        return t('jars.familyHistory.movedIn', { who: name, jar: line.otherJarName ?? '' });
      default:
        return t('jars.familyHistory.saved', {
          who: name,
          month: line.month ? monthLong(line.month) : '',
        });
    }
  };
}

/** The history's first line, without money: who started the jar for the family or shared it, and when. */
export function useFamilyStartText(family: JarFamily) {
  const { t } = useTranslation();
  const who = useWho(family);
  return (jar: Jar) => {
    const name = who(family.sharedById).name;
    return family.started
      ? t('jars.familyHistory.started', { who: name })
      : t('jars.familyHistory.shared', { who: name, jar: jar.name });
  };
}

/** The initial of whose a history line is. */
export function useInitialOf(family: JarFamily) {
  const who = useWho(family);
  return (personId: string) => who(personId).initial;
}
