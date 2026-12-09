import { createContext, useContext } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { familyQuery, type FamilyMember } from '../family/familyApi';

/** The family's people as the Categories page names them (F-035). */
export interface FamilyPeople {
  /** The others' names as one: "Andriy", "Andriy and Iryna". */
  others: string;
  /** How many others there are: the texts' plurals ("has" / "have", "both" / "all"). */
  count: number;
  /** "you and Andriy", inside a sentence. */
  withYou: string;
  /** "You and Andriy", at a sentence's start. */
  WithYou: string;
  /** Everyone, for the family's initials. */
  members: FamilyMember[];
  familyName: string;
}

/**
 * The signed-in person's family for the Categories page: `undefined` while it loads, `null` without a family. Asked only
 * when the categories say someone else is in it (`enabled`).
 */
export function useFamilyPeople(enabled: boolean): FamilyPeople | null | undefined {
  const { t, i18n } = useTranslation();
  const family = useQuery({ ...familyQuery, enabled });
  if (!enabled) return null;
  if (family.isPending) return undefined;
  if (!family.data) return null;
  const list = new Intl.ListFormat(i18n.language, { type: 'conjunction' });
  const others = family.data.members.filter((member) => !member.isYou).map((m) => m.displayName);
  return {
    others: list.format(others),
    count: Math.max(others.length, 1),
    withYou: list.format([t('categories.family.you'), ...others]),
    WithYou: list.format([t('categories.family.You'), ...others]),
    members: family.data.members,
    familyName: family.data.name,
  };
}

/** The family on the Categories page and its sheets: null without one (the page as before F-035). */
export const FamilyPeopleContext = createContext<FamilyPeople | null>(null);

export function useFamilyHere(): FamilyPeople | null {
  return useContext(FamilyPeopleContext);
}
