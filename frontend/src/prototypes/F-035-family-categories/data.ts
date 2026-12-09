import type { CategoryKind } from '../../features/categories/categoriesApi';
import { DEFAULT_CATEGORIES } from '../../features/categories/categoriesTestData';

/** F-035: a group or category every member has (Family) or only its person (Mine). */
export type Share = 'Family' | 'Mine';

/** Hidden only in your set ("Hide for me", Q-016 point 3) or in everyone's. */
export type Hidden = 'me' | 'everyone';

export interface ProtoCategory {
  id: string;
  name: string;
  share: Share;
  hidden?: Hidden;
  /** Your transactions in it. */
  count: number;
  /** The others' transactions in their copies (a Family one): removing it for everyone hides it when there are any. */
  othersCount: number;
  /** F-030: its money isn't shown to the family; a private one stays Mine until shared, asked first. */
  isPrivate: boolean;
  /** The partner has one of the same group and name: sharing links the two instead of adding one. */
  partnerHasTwin?: boolean;
  /** Just added from the family you joined. */
  isNew?: boolean;
}

export interface ProtoGroup {
  id: string;
  name: string;
  kind: CategoryKind;
  share: Share;
  hidden?: Hidden;
  isNew?: boolean;
  categories: ProtoCategory[];
}

/** The other member of the couple in the prototype. */
export const PARTNER = 'Andriy';
export const YOU = 'Olena';

const UNUSED = new Set(['Tax', 'Sport', 'Games', 'Driving', 'Emergency']);

/** A steady fake count from a name, as the Categories stories do. */
function countOf(name: string, seed: number) {
  if (UNUSED.has(name)) return 0;
  let hash = seed;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) % 100_003;
  return 3 + (hash % 140);
}

/** Only Olena's: Piano lessons (Andriy doesn't play), English lessons (Andriy has his own: sharing links them). */
const MINE: Record<string, Partial<ProtoCategory>> = {
  'Piano lessons': {},
  'English lessons': { partnerHasTwin: true },
  Therapy: { isPrivate: true },
};

/**
 * Olena's set in a family with Andriy, after F-035's release (Q-016 point 2): the default set is Family, linked with
 * Andriy's; Piano lessons, English lessons and the private Therapy are only hers, and so is the group Car (Andriy
 * doesn't drive); Games is hidden only for her. With `joined`, Olena has just joined: Pets and Cleaning came from the
 * family.
 */
export function startingSet({ joined = false }: { joined?: boolean } = {}): ProtoGroup[] {
  const groups: ProtoGroup[] = DEFAULT_CATEGORIES.groups.map((group) => ({
    id: group.id,
    name: group.name,
    kind: group.kind,
    share: 'Family',
    categories: group.categories.map((category) => {
      const mine = MINE[category.name];
      return {
        id: category.id,
        name: category.name,
        share: mine ? 'Mine' : 'Family',
        hidden: category.name === 'Games' ? 'me' : undefined,
        count: countOf(category.name, 7),
        othersCount: mine ? 0 : countOf(category.name, 11),
        isPrivate: false,
        ...mine,
      };
    }),
  }));
  const add = (groupName: string, name: string) => {
    groups
      .find((g) => g.name === groupName)
      ?.categories.splice(-1, 0, {
        id: `joined-${name}`,
        name,
        share: 'Family',
        count: 0,
        othersCount: countOf(name, 11),
        isPrivate: false,
        isNew: true,
      });
  };
  if (joined) {
    add('Daily living', 'Pets');
    add('Home expenses', 'Cleaning');
  }
  // Hidden ones after the shown ones, as the API sends them
  for (const group of groups)
    group.categories.sort((a, b) => Number(Boolean(a.hidden)) - Number(Boolean(b.hidden)));
  groups.push({
    id: 'group-car',
    name: 'Car',
    kind: 'Expense',
    share: 'Mine',
    categories: [
      { id: 'car-fuel', name: 'Fuel', share: 'Mine', count: 31, othersCount: 0, isPrivate: false },
      {
        id: 'car-parking',
        name: 'Parking',
        share: 'Mine',
        count: 12,
        othersCount: 0,
        isPrivate: false,
      },
    ],
  });
  return groups;
}
