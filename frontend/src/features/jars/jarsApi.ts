import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../shared/api/client';
import type { components } from '../../shared/api/schema';
import { accountsQuery } from '../accounts/accountsApi';
import { budgetKey } from '../budget/budgetApi';

type Schemas = components['schemas'];

export type JarIconName = Schemas['JarIcon'];
export type JarColor = Schemas['JarColor'];
export type JarMoveKind = Schemas['JarMoveKind'];

/** A jar's money on one account: in the jar's currency and in the account's (F-034). */
export interface JarPlace {
  accountId: string;
  accountName: string;
  accountCurrency: string;
  amount: number;
  accountAmount: number;
}

/**
 * One line of a jar's history, newest first; `amount` in the jar's currency, negative when it came out. `personId` is
 * whose account it is on (F-037); another member's Hidden account has no id or name.
 */
export interface JarHistoryLine {
  id: string;
  date: string;
  kind: JarMoveKind;
  amount: number;
  accountId: string | null;
  accountName: string | null;
  accountCurrency: string;
  accountAmount: number;
  otherJarName: string | null;
  /** `2026-11`, for a month's saved money. */
  month: string | null;
  personId: string;
  /** Money put in that was earned before its month, left out of the month's budget (B-045). */
  notCounted: boolean;
}

/** Someone who saves in a family jar (F-037): their part, and where it lies (another's Hidden account unnamed). */
export interface JarPerson {
  id: string;
  name: string;
  isYou: boolean;
  saved: number;
  places: { accountName: string | null; amount: number }[];
}

/**
 * What only a family jar has (F-037): who started it (`started`) or shared it with the family and when, each one's
 * part (you first), and whether it can be yours again (nobody else has put money in).
 */
export interface JarFamily {
  sharedById: string;
  started: boolean;
  sharedOn: string;
  people: JarPerson[];
  canBeMine: boolean;
}

/**
 * A saving jar (F-034) as the page uses it: a goal that sets money aside inside the person's accounts. `by` is the
 * target month (`2027-12`); `saved` what is in it; `plannedThisMonth` what this month's budget plans for it. A family
 * jar (F-037) has `family`: its `saved` and history are everyone's, its plan the family's month, and its `places`
 * only yours.
 */
export interface Jar {
  id: string;
  name: string;
  icon: JarIconName;
  color: JarColor;
  currency: string;
  goal: number | null;
  by: string | null;
  note: string | null;
  saved: number;
  places: JarPlace[];
  history: JarHistoryLine[];
  plannedThisMonth: number | null;
  setAsideThisMonth: number;
  family: JarFamily | null;
  /** F-039: the Taxes jar, filled only by the app with each month's quarterly taxes. */
  isTaxReserve?: boolean;
}

export const toJar = (item: Schemas['JarItem']): Jar => ({
  id: item.id,
  name: item.name,
  icon: item.icon,
  color: item.color,
  currency: item.currency,
  goal: item.goal === null ? null : Number(item.goal),
  by: item.by,
  note: item.note,
  saved: Number(item.saved),
  places: item.places.map((place) => ({
    accountId: place.accountId,
    accountName: place.accountName,
    accountCurrency: place.accountCurrency,
    amount: Number(place.amount),
    accountAmount: Number(place.accountAmount),
  })),
  history: item.history.map((line) => ({
    id: line.id,
    date: line.date,
    kind: line.kind,
    amount: Number(line.amount),
    accountId: line.accountId,
    accountName: line.accountName,
    accountCurrency: line.accountCurrency,
    accountAmount: Number(line.accountAmount),
    otherJarName: line.otherJarName,
    month: line.month,
    personId: line.personId,
    notCounted: line.notCounted,
  })),
  plannedThisMonth: item.plannedThisMonth === null ? null : Number(item.plannedThisMonth),
  setAsideThisMonth: Number(item.setAsideThisMonth),
  isTaxReserve: item.isTaxReserve ?? false,
  family: item.family
    ? {
        sharedById: item.family.sharedById,
        started: item.family.started,
        sharedOn: item.family.sharedOn,
        canBeMine: item.family.canBeMine,
        people: item.family.people.map((person) => ({
          id: person.id,
          name: person.name,
          isYou: person.isYou,
          saved: Number(person.saved),
          places: person.places.map((place) => ({
            accountName: place.accountName,
            amount: Number(place.amount),
          })),
        })),
      }
    : null,
});

/** The person's jars: fetched again after a change to a jar, its money or the month's plan for it. */
export const jarsKey = ['jars'] as const;

export const jarsQuery = queryOptions({
  queryKey: jarsKey,
  queryFn: async ({ signal }): Promise<Jar[]> => {
    const { data, response } = await apiClient.GET('/api/jars', { signal });
    if (!response.ok || !data)
      throw new Error(`Couldn't load the jars: ${String(response.status)}`);
    return data.map(toJar);
  },
});

/** A new jar (`forFamily`: the family's, F-037) or the edited one (whose it is stays). */
export type SaveJarRequest = Omit<Schemas['SaveJarRequest'], 'goal'> & { goal: number | null };

/**
 * What a refused change said about a field (`amount`, `currency`, `parts`); the dialogs check first and say it in
 * their own words, so this is for a change made elsewhere meanwhile.
 */
export class JarRefused extends Error {
  readonly field: string;

  constructor(field: string, message: string) {
    super(message);
    this.field = field;
  }
}

async function refusalOf(response: Response, fallback: string): Promise<Error> {
  const problem = (await response.json().catch(() => null)) as {
    title?: string;
    errors?: Record<string, string[]>;
  } | null;
  const [field, texts] = Object.entries(problem?.errors ?? {})[0] ?? [];
  if (response.status === 400 && field && texts?.[0]) return new JarRefused(field, texts[0]);
  return new Error(`${fallback}: ${String(response.status)}`);
}

/** Jar money changes what of each account is free, and what the month's budget shows as set aside. */
function useRefresh() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: jarsKey }),
      queryClient.invalidateQueries({ queryKey: accountsQuery.queryKey }),
      queryClient.invalidateQueries({ queryKey: budgetKey }),
    ]);
}

const reorderKey = ['jars-order'] as const;

/**
 * Keeps the person's own order of their jars (I-056): the page and every list of jars have it at once, before the server
 * answers. Moves made one after another are saved in turn, and the last one fetches the jars again; one that couldn't
 * be saved brings back the order the server has (`onFailed` says so).
 */
export function useReorderJars(onFailed: () => void) {
  const queryClient = useQueryClient();
  const { mutate } = useMutation({
    mutationKey: reorderKey,
    scope: { id: 'jars-order' },
    mutationFn: async (jarIds: string[]) => {
      const { response } = await apiClient.PUT('/api/jars/order', { body: { jarIds } });
      if (!response.ok)
        throw new Error(`Couldn’t save the order of the jars: ${String(response.status)}`);
    },
    onError: onFailed,
    onSettled: async () => {
      if (queryClient.isMutating({ mutationKey: reorderKey }) > 1) return;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: jarsKey }),
        queryClient.invalidateQueries({ queryKey: budgetKey }),
      ]);
    },
  });
  return async (jarIds: string[]) => {
    // A fetch under way would bring the old order back
    await queryClient.cancelQueries({ queryKey: jarsKey });
    queryClient.setQueryData(jarsQuery.queryKey, (jars) =>
      jars?.toSorted((a, b) => jarIds.indexOf(a.id) - jarIds.indexOf(b.id)),
    );
    mutate(jarIds);
  };
}

/** Adds a jar (no `id`) or saves the edited one. */
export function useSaveJar() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, request }: { id?: string; request: SaveJarRequest }) => {
      const { data, response } = id
        ? await apiClient.PUT('/api/jars/{id}', { params: { path: { id } }, body: request })
        : await apiClient.POST('/api/jars', { body: request });
      if (!response.ok || !data) throw await refusalOf(response, "Couldn't save the jar");
      return toJar(data);
    },
    onSettled: refresh,
  });
}

/**
 * Shares a jar of yours with the family (`share`), or makes a family jar yours again (`mine`) while nobody else has
 * put money in (F-037).
 */
export function useJarOwner() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, to }: { id: string; to: 'share' | 'mine' }) => {
      const { data, response } =
        to === 'share'
          ? await apiClient.POST('/api/jars/{id}/share', { params: { path: { id } } })
          : await apiClient.POST('/api/jars/{id}/make-mine', { params: { path: { id } } });
      if (!response.ok || !data)
        throw await refusalOf(response, "Couldn't change whose the jar is");
      return toJar(data);
    },
    onSettled: refresh,
  });
}

/** Closes a jar: it leaves the list, its history stays, its money becomes free. */
export function useCloseJar() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (id: string) => {
      const { response } = await apiClient.POST('/api/jars/{id}/close', {
        params: { path: { id } },
      });
      // Gone already (another device): what was asked for
      if (!response.ok && response.status !== 404)
        throw new Error(`Couldn't close the jar: ${String(response.status)}`);
    },
    onSettled: refresh,
  });
}

export type JarMoveAction = Schemas['JarMoveAction'];

/**
 * Money into a jar from an account (typed in the account's currency), out of it back to one, or to another jar (both
 * in the jar's currency). `toBudget`: money taken out is added to this month's budget to spend (I-053). `notCounted`:
 * money put in was earned before this month, so its budget leaves it out (B-045).
 */
export function useMoveJarMoney() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({
      jarId,
      action,
      accountId,
      amount,
      toJarId,
      toBudget = false,
      notCounted = false,
    }: {
      jarId: string;
      action: JarMoveAction;
      accountId: string;
      amount: number;
      toJarId?: string;
      toBudget?: boolean;
      notCounted?: boolean;
    }) => {
      const { data, response } = await apiClient.POST('/api/jars/{id}/moves', {
        params: { path: { id: jarId } },
        body: { action, accountId, amount, toJarId: toJarId ?? null, toBudget, notCounted },
      });
      if (!response.ok || !data) throw await refusalOf(response, "Couldn't move the money");
      return toJar(data);
    },
    onSettled: refresh,
  });
}

/** Counts money you put into a jar in its month's budget, or leaves it out (B-045). */
export function useChangeJarMove() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({
      jarId,
      moveId,
      notCounted,
    }: {
      jarId: string;
      moveId: string;
      notCounted: boolean;
    }) => {
      const { data, response } = await apiClient.PUT('/api/jars/{id}/moves/{moveId}', {
        params: { path: { id: jarId, moveId } },
        body: { notCounted },
      });
      if (!response.ok || !data)
        throw await refusalOf(response, 'Couldn’t change the jar’s history');
      return toJar(data);
    },
    onSettled: refresh,
  });
}

export type SavedMoneyWay = Schemas['SavedMoneyWay'];

/**
 * A month's saved money split across jars, each part from an account (F-034); with `family`, the family's month's, into
 * the family's jars (I-043).
 */
export function usePutSavedMoney() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({
      family = false,
      ...request
    }: {
      month: string;
      way: SavedMoneyWay;
      parts: { jarId: string; accountId: string; amount: number }[];
      family?: boolean;
    }) => {
      const { response } = await apiClient.POST('/api/jars/saved-money', {
        body: { ...request, family },
      });
      if (!response.ok) throw await refusalOf(response, "Couldn't put the money into jars");
    },
    onSettled: refresh,
  });
}
