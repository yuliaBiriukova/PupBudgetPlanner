import { ownersFamily } from '../family/familyTestData';
import type { Family } from '../family/familyApi';
import type { CategoriesOverview, Category, CategoryGroup, CategoryKind } from './categoriesApi';

const DEFAULT_SET: [string, CategoryKind, string[]][] = [
  ['Income', 'Income', ['Salary', 'Gifts', 'Other']],
  [
    'Home expenses',
    'Expense',
    [
      'Rent',
      'Bills',
      'Home supplies',
      'Electronics',
      'Bank commission',
      'Gifts',
      'Tax',
      'Delivery',
      'Other',
    ],
  ],
  [
    'Daily living',
    'Expense',
    ['Groceries', 'Clothing', 'Eating out', 'Transportation', 'Salon/Barber', 'Sport'],
  ],
  ['Health', 'Expense', ['Doctor/Dentist', 'Medicine/Drugs/Skincare', 'Emergency', 'Therapy']],
  ['Education', 'Expense', ['English lessons', 'Piano lessons', 'Driving']],
  ['Entertainment', 'Expense', ['Activities', 'Books', 'Games', 'Hobbies', 'Vacation']],
  ['Subscriptions', 'Expense', ['Spotify', 'Phone', 'Subscriptions']],
];

/** Categories nobody has used yet: removing them deletes them (F-029). */
const UNUSED = new Set(['Tax', 'Sport', 'Games', 'Driving', 'Emergency']);

/** A steady fake count of transactions from a name, so every story and test shows the same. */
function countOf(name: string) {
  if (UNUSED.has(name)) return 0;
  let hash = 7;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) % 100_003;
  return 3 + (hash % 140);
}

/**
 * The default set every person gets (PRODUCT.md "Default categories"), as the API sends it: nothing hidden, five
 * categories never used (Tax, Sport, Emergency, Driving, Games), the others with a few transactions.
 */
export const DEFAULT_CATEGORIES: CategoriesOverview = {
  groups: DEFAULT_SET.map(([name, kind, categories], group) => ({
    id: `group-${String(group + 1)}`,
    name,
    kind,
    isHidden: false,
    isPrivate: false,
    categories: categories.map((category, index) => ({
      id: `group-${String(group + 1)}-${String(index + 1)}`,
      name: category,
      isHidden: false,
      transactionCount: countOf(category),
      isPrivate: false,
    })),
  })),
};

/**
 * The set after some changes (F-029): Netflix hidden in Subscriptions (9 transactions), and a hidden group "Car" with
 * its hidden Fuel (14 transactions).
 */
export const EDITED_CATEGORIES: CategoriesOverview = {
  groups: [
    ...DEFAULT_CATEGORIES.groups.map((group) =>
      group.name === 'Subscriptions'
        ? {
            ...group,
            categories: [
              ...group.categories,
              {
                id: 'group-7-netflix',
                name: 'Netflix',
                isHidden: true,
                transactionCount: 9,
                isPrivate: false,
              },
            ],
          }
        : group,
    ),
    {
      id: 'group-car',
      name: 'Car',
      kind: 'Expense',
      isHidden: true,
      isPrivate: false,
      categories: [
        {
          id: 'group-car-fuel',
          name: 'Fuel',
          isHidden: true,
          transactionCount: 14,
          isPrivate: false,
        },
      ],
    },
  ],
};

export const NO_CATEGORIES: CategoriesOverview = { groups: [] };

/** Olena and Andriy's family (F-035): Olena started Kovalenko with Andriy only. */
export function coupleFamily(): Family {
  const family = ownersFamily();
  return { ...family, members: family.members.filter((m) => m.displayName !== 'Iryna') };
}

/** Only Olena's (F-035): Piano lessons, English lessons (Andriy has one too: sharing links them) and the private Therapy. */
const ONLY_OLENAS: Record<string, Partial<Category>> = {
  'Piano lessons': {},
  'English lessons': { othersHaveTwin: true },
  Therapy: { isPrivate: true },
};

/** A steady fake count of Andriy's transactions in his copy of a Family category. */
function andriysCountOf(name: string) {
  return UNUSED.has(name) ? 0 : (countOf(name) * 7) % 90;
}

/**
 * Olena's set in a family with Andriy (F-035, the final prototype's): the default set is the family's, linked with
 * Andriy's; Piano lessons, English lessons and the private Therapy are only hers, and so is the group Car; Games is
 * hidden only for her. With `joined`, Olena has just joined: Pets and Cleaning came with the family, marked new.
 */
export function familyCategories({
  joined = false,
}: { joined?: boolean } = {}): CategoriesOverview {
  const groups: CategoryGroup[] = DEFAULT_CATEGORIES.groups.map((group) => ({
    ...group,
    isFamily: true,
    hiddenForMe: false,
    categories: group.categories.map((category) => {
      const mine = ONLY_OLENAS[category.name];
      const games = category.name === 'Games';
      return {
        ...category,
        isFamily: !mine,
        isHidden: games,
        hiddenForMe: games,
        familyTransactionCount: mine ? 0 : andriysCountOf(category.name),
        othersHaveTwin: false,
        isNew: false,
        ...mine,
      };
    }),
  }));
  const add = (groupName: string, name: string) => {
    groups
      .find((g) => g.name === groupName)
      ?.categories.push({
        id: `joined-${name.toLowerCase()}`,
        name,
        isHidden: false,
        transactionCount: 0,
        isPrivate: false,
        isFamily: true,
        hiddenForMe: false,
        familyTransactionCount: andriysCountOf(name),
        othersHaveTwin: false,
        isNew: true,
      });
  };
  if (joined) {
    add('Daily living', 'Pets');
    add('Home expenses', 'Cleaning');
  }
  // Hidden ones after the shown ones, as the API sends them
  for (const group of groups)
    group.categories.sort((a, b) => Number(a.isHidden) - Number(b.isHidden));
  const mine = (id: string, name: string, transactionCount: number): Category => ({
    id,
    name,
    isHidden: false,
    transactionCount,
    isPrivate: false,
    isFamily: false,
    hiddenForMe: false,
    familyTransactionCount: 0,
    othersHaveTwin: false,
    isNew: false,
  });
  groups.push({
    id: 'group-car',
    name: 'Car',
    kind: 'Expense',
    isHidden: false,
    isPrivate: false,
    isFamily: false,
    hiddenForMe: false,
    categories: [mine('car-fuel', 'Fuel', 31), mine('car-parking', 'Parking', 12)],
  });
  return { groups, inFamily: true, joinedNote: joined };
}
