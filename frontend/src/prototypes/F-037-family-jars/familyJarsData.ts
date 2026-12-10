import type { components } from '../../shared/api/schema';
import type { AccountsOverview, AccountsTotal } from '../../features/accounts/accountsApi';
import { familyOf, familyViewsRoutes } from '../../features/family/familyViewsFakeApi';
import { JARS, OVERVIEW_WITH_JARS, TOTAL_WITH_JARS } from '../../features/jars/jarsTestData';
import { plannedMonth } from '../../features/budget/budgetTestData';
import { familyMonth } from '../../features/budget/familyBudgetTestData';
import type { MockRoutes } from '../../test/mockRoutes';

type JarItem = components['schemas']['JarItem'];

/** Who did something in a family jar: you (Olena, signed in) or Andriy. */
export type PersonKey = 'you' | 'andriy';

/** One person's money in a family jar, on one account; a Hidden account (F-030) has no name for the others. */
export interface PartPlace {
  account: string | null;
  amount: number;
}

/** One line of a family jar's history: who, what, from where (none for a Hidden account), when. */
export interface FamilyLine {
  id: string;
  date: string;
  who: PersonKey;
  kind: 'PutIn' | 'TakeOut' | 'Started' | 'Shared';
  amount: number;
  account: string | null;
}

/** What only a family jar has: each member's part, where it lies and the history with who did what. */
export interface FamilyJarInfo {
  parts: Record<PersonKey, PartPlace[]>;
  history: FamilyLine[];
  /** This month's plan in your own month (Q-018 point 5): your part. */
  yourPlan: number | null;
}

export const ANDRIY = 'Andriy';

const sum = (places: PartPlace[]) => places.reduce((total, place) => total + place.amount, 0);

/**
 * The two family jars: the Apartment, Olena's own jar shared with the family on 1 Nov (Andriy put in since, part of it
 * from a Hidden account), and Italy, which Andriy started.
 */
export const FAMILY_JARS: Record<string, FamilyJarInfo> = {
  apartment: {
    parts: {
      you: [{ account: 'Deposit for the new apartment', amount: 100_000 }],
      andriy: [
        { account: 'Salary card', amount: 60_000 },
        { account: null, amount: 25_000 },
      ],
    },
    history: [
      {
        id: 'a5',
        date: '2026-12-01',
        who: 'andriy',
        kind: 'PutIn',
        amount: 10_000,
        account: 'Salary card',
      },
      { id: 'a4', date: '2026-11-20', who: 'andriy', kind: 'PutIn', amount: 25_000, account: null },
      {
        id: 'a3',
        date: '2026-11-02',
        who: 'andriy',
        kind: 'PutIn',
        amount: 50_000,
        account: 'Salary card',
      },
      { id: 'a2', date: '2026-11-01', who: 'you', kind: 'Shared', amount: 0, account: null },
      {
        id: 'a1',
        date: '2025-01-05',
        who: 'you',
        kind: 'PutIn',
        amount: 100_000,
        account: 'Deposit for the new apartment',
      },
    ],
    yourPlan: null,
  },
  italy: {
    parts: {
      you: [{ account: 'Privat card', amount: 12_000 }],
      andriy: [{ account: 'Mono white', amount: 18_000 }],
    },
    history: [
      {
        id: 'i6',
        date: '2026-12-03',
        who: 'andriy',
        kind: 'PutIn',
        amount: 8_000,
        account: 'Mono white',
      },
      {
        id: 'i5',
        date: '2026-12-01',
        who: 'you',
        kind: 'PutIn',
        amount: 6_000,
        account: 'Privat card',
      },
      {
        id: 'i4',
        date: '2026-11-15',
        who: 'andriy',
        kind: 'PutIn',
        amount: 10_000,
        account: 'Mono white',
      },
      {
        id: 'i3',
        date: '2026-11-15',
        who: 'you',
        kind: 'PutIn',
        amount: 6_000,
        account: 'Privat card',
      },
      { id: 'i1', date: '2026-11-14', who: 'andriy', kind: 'Started', amount: 0, account: null },
    ],
    yourPlan: 6_000,
  },
};

/** Each member's part of a family jar. */
export function partsOf(info: FamilyJarInfo): Record<PersonKey, number> {
  return { you: sum(info.parts.you), andriy: sum(info.parts.andriy) };
}

const personal = JARS.filter((jar) => jar.id !== 'apartment');
const apartment = JARS.find((jar) => jar.id === 'apartment');

/**
 * The jars the API gives Olena: her own four, then the family's two. A family jar's `saved` is everyone's; its places
 * and history are only hers, so Take out offers only what is on her accounts (Q-018: only its owner frees it).
 */
export const PROTOTYPE_JARS: JarItem[] = [
  ...(apartment
    ? [
        {
          ...apartment,
          saved: 185_000,
          note: 'The first payment for a two-room flat',
        },
      ]
    : []),
  {
    id: 'italy',
    name: 'Italy in September',
    icon: 'Plane',
    color: 'Orange',
    currency: 'UAH',
    goal: 80_000,
    by: '2027-08',
    note: 'Two weeks, Bologna and the sea',
    saved: 30_000,
    places: [
      {
        accountId: 'privat',
        accountName: 'Privat card',
        accountCurrency: 'UAH',
        amount: 12_000,
        accountAmount: 12_000,
      },
    ],
    history: [],
    plannedThisMonth: 6_000,
    setAsideThisMonth: 6_000,
    closedAt: null,
  },
  ...personal,
];

/** Olena's accounts: Italy's 12 000 sits on the Privat card next to the Carpathians' 12 000. */
const OVERVIEW: AccountsOverview = {
  ...OVERVIEW_WITH_JARS,
  accounts: OVERVIEW_WITH_JARS.accounts.map((account) =>
    account.id === 'privat' ? { ...account, inJars: 24_000 } : account,
  ),
};

const TOTAL: AccountsTotal = { ...TOTAL_WITH_JARS, inJars: (TOTAL_WITH_JARS.inJars ?? 0) + 12_000 };

/** The app's fake API as Olena in a family with Andriy, with the jars above. */
export function familyJarsRoutes(): MockRoutes {
  return {
    ...familyViewsRoutes(familyOf('Couple')),
    '/api/accounts': { json: OVERVIEW },
    '/api/accounts/total': { json: TOTAL },
    '/api/jars': { json: PROTOTYPE_JARS },
    '/api/rates': {
      json: { date: '2026-12-10', status: 'Current', rates: [{ currency: 'USD', rate: 41.35 }] },
    },
    'POST /api/jars': { json: PROTOTYPE_JARS[0] },
    'PUT /api/jars/{id}': { json: PROTOTYPE_JARS[0] },
    'POST /api/jars/{id}/moves': { json: PROTOTYPE_JARS[0] },
    'POST /api/jars/{id}/close': { status: 204 },
    // Both months planned: no reminder banner over the page
    '/api/budget': (_, query) => ({ json: plannedMonth(query.get('month') ?? '2026-12') }),
    '/api/budget/family': (_, query) => ({ json: familyMonth(query.get('month') ?? '2026-12') }),
    '/api/push/key': { json: { publicKey: null } },
  };
}
