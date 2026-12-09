import type { CategoryKind } from '../../features/categories/categoriesApi';
import { ownersFamily } from '../../features/family/familyTestData';
import { PARTNER, type ProtoGroup, type Share } from './data';

/** The prototype's variants: they differ in how Family and Mine are shown and changed. */
export type Variant = 'marked' | 'runs' | 'switch';

export const shownOf = (group: ProtoGroup) => group.categories.filter((c) => !c.hidden);
export const hiddenOf = (group: ProtoGroup) => group.categories.filter((c) => c.hidden);
export const groupsOf = (groups: readonly ProtoGroup[], kind: CategoryKind) =>
  groups.filter((g) => g.kind === kind && !g.hidden);
export const sameName = (a: string, b: string) =>
  a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

export function findCategory(groups: readonly ProtoGroup[], id: string) {
  for (const group of groups) {
    const category = group.categories.find((c) => c.id === id);
    if (category) return { group, category };
  }
  return undefined;
}

/** Olena and Andriy: the couple of the prototype, for their initials. */
export const COUPLE = ownersFamily().members.filter((m) => m.displayName !== 'Iryna');

/** What sharing it or making it yours does, in words. */
export function shareText(
  share: Share,
  { was, twin, group }: { was?: Share; twin?: boolean; group?: ProtoGroup },
) {
  if (share === 'Family') {
    if (was === 'Mine' && twin)
      return `${PARTNER} has one of the same name: the two are linked, nothing doubles. A change to it is for both of you.`;
    if (group?.share === 'Mine')
      return `${PARTNER} gets it too, with the group ${group.name}. A change to it is for both of you.`;
    return `${PARTNER} gets it too. A change to it is for both of you.`;
  }
  return was === 'Family'
    ? `Only you have it from now on. ${PARTNER}’s copy stays, with ${PARTNER}’s transactions in it.`
    : `Only you have it. ${PARTNER} doesn’t get it.`;
}
