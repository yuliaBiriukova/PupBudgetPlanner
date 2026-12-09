import type { MockAnswer, MockRoutes } from '../../test/mockFetch';
import type { CategoriesOverview, Category, CategoryGroup, CategoryKind } from './categoriesApi';
import { groupRemoval, sameName, shownOf } from './categoryRules';

interface CategoryBody {
  groupId: string;
  name: string;
  place: number | null;
  forFamily?: boolean;
}

interface GroupBody {
  kind: CategoryKind;
  name: string;
  place: number | null;
  forFamily?: boolean;
}

const nameTaken: MockAnswer = {
  status: 400,
  json: { errors: { name: ['This name is already in use there.'] } },
};
const notFound: MockAnswer = { status: 404 };
const conflict: MockAnswer = { status: 409 };

/** Puts an item at a place in a list (the end when none or past it). */
function insert<T>(list: T[], item: T, place: number | null | undefined) {
  list.splice(Math.min(place ?? list.length, list.length), 0, item);
}

/**
 * The categories API of the stories (F-029), keeping every change while the story is shown, with the API's rules
 * (`CategorySet`): unique names, places among the shown ones, hide instead of delete once used, a group goes only
 * without shown categories and not as the last of its kind. `fail` answers every change with a 500.
 * In a family (`inFamily`, F-035): a Family one is added for everyone, Hide for me hides only Olena's, removing it for
 * everyone counts Andriy's transactions too, Share / Make it mine and closing the note after joining.
 */
export function fakeCategoriesRoutes(
  start: CategoriesOverview,
  { fail = false }: { fail?: boolean } = {},
): MockRoutes {
  let groups: CategoryGroup[] = structuredClone(start.groups);
  let joinedNote = start.joinedNote ?? false;
  const inFamily = start.inFamily ?? false;
  let next = 1;
  const done: MockAnswer = { status: 204 };
  const failed: MockAnswer = { status: 500 };

  const find = (id: string) => {
    for (const group of groups) {
      const category = group.categories.find((c) => c.id === id);
      if (category) return { group, category };
    }
    return undefined;
  };
  /** A shown category at a place among the group's shown ones, the hidden ones after them. */
  const place = (group: CategoryGroup, category: Category, at: number | null | undefined) => {
    const shown = shownOf(group).filter((c) => c.id !== category.id);
    insert(shown, category, at);
    group.categories = [...shown, ...group.categories.filter((c) => c.isHidden)];
  };
  const placeGroup = (group: CategoryGroup, at: number | null | undefined) => {
    const rest = groups.filter((g) => g.id !== group.id);
    const shown = rest.filter((g) => g.kind === group.kind && !g.isHidden);
    const before = shown[at ?? shown.length];
    const index = before
      ? rest.indexOf(before)
      : rest.findLastIndex((g) => g.kind === 'Income' || group.kind === 'Expense') + 1;
    rest.splice(index, 0, group);
    groups = rest;
  };
  const clash = (group: CategoryGroup, name: string, self?: string) =>
    group.categories.some((c) => c.id !== self && sameName(c.name, name));

  return {
    '/api/categories': () => ({ json: { groups, inFamily, joinedNote } }),

    'POST /api/categories': (body) => {
      if (fail) return failed;
      const { groupId, name, place: at, forFamily = false } = body as CategoryBody;
      const group = groups.find((g) => g.id === groupId);
      if (!group) return notFound;
      if (forFamily && !(inFamily && group.isFamily)) return conflict;
      if (clash(group, name)) return nameTaken;
      const category: Category = {
        id: `new-${String(next++)}`,
        name,
        isHidden: false,
        transactionCount: 0,
        isPrivate: false,
        isFamily: forFamily,
        familyTransactionCount: 0,
      };
      place(group, category, at);
      return { json: { id: category.id } };
    },

    'PUT /api/categories/{id}': (body, _, { id = '' }) => {
      if (fail) return failed;
      const { groupId, name, place: at } = body as CategoryBody;
      const found = find(id);
      const group = groups.find((g) => g.id === groupId);
      if (!found || !group) return notFound;
      if (found.category.isHidden || group.kind !== found.group.kind) return conflict;
      if (clash(group, name, id)) return nameTaken;
      found.category.name = name;
      // A Family one moved into a group only Olena has makes the group the family's (F-035)
      if (found.category.isFamily) group.isFamily = true;
      if (group.id !== found.group.id)
        found.group.categories = found.group.categories.filter((c) => c.id !== id);
      place(group, found.category, at);
      return { status: 204 };
    },

    'DELETE /api/categories/{id}': (_, query, { id = '' }) => {
      if (fail) return failed;
      const found = find(id);
      if (!found) return notFound;
      const { group, category } = found;
      const familyOne = inFamily && Boolean(category.isFamily);
      const forMe = familyOne && query.get('forMe') === 'true';
      const used =
        category.transactionCount + (familyOne ? (category.familyTransactionCount ?? 0) : 0);
      group.categories = group.categories.filter((c) => c.id !== id);
      if (!forMe && used === 0) return { json: { removal: 'Deleted' } };
      group.categories.push({ ...category, isHidden: true, hiddenForMe: forMe });
      return { json: { removal: 'Hidden' } };
    },

    'POST /api/categories/{id}/share': (_, __, { id = '' }) => {
      if (fail) return failed;
      const found = find(id);
      if (!found) return notFound;
      if (!inFamily) return conflict;
      found.category.isFamily = true;
      found.category.isPrivate = false;
      found.group.isFamily = true;
      return done;
    },

    'POST /api/categories/{id}/make-mine': (_, __, { id = '' }) => {
      if (fail) return failed;
      const found = find(id);
      if (!found) return notFound;
      found.category.isFamily = false;
      found.category.familyTransactionCount = 0;
      return done;
    },

    'POST /api/categories/joined-note/close': () => {
      if (fail) return failed;
      joinedNote = false;
      for (const group of groups) for (const category of group.categories) category.isNew = false;
      return done;
    },

    'POST /api/categories/{id}/restore': (_, __, { id = '' }) => {
      if (fail) return failed;
      const found = find(id);
      if (!found) return notFound;
      found.category.isHidden = false;
      found.category.hiddenForMe = false;
      found.group.isHidden = false;
      found.group.hiddenForMe = false;
      place(found.group, found.category, null);
      return { status: 204 };
    },

    'POST /api/categories/groups': (body) => {
      if (fail) return failed;
      const { kind, name, place: at, forFamily = false } = body as GroupBody;
      if (forFamily && !inFamily) return conflict;
      if (groups.some((g) => sameName(g.name, name))) return nameTaken;
      const group: CategoryGroup = {
        id: `new-group-${String(next++)}`,
        name,
        kind,
        isHidden: false,
        isPrivate: false,
        isFamily: forFamily,
        categories: [],
      };
      placeGroup(group, at);
      return { json: { id: group.id } };
    },

    'PUT /api/categories/groups/{id}': (body, _, { id = '' }) => {
      if (fail) return failed;
      const { name, place: at } = body as GroupBody;
      const group = groups.find((g) => g.id === id);
      if (!group) return notFound;
      if (group.isHidden) return conflict;
      if (groups.some((g) => g.id !== id && sameName(g.name, name))) return nameTaken;
      group.name = name;
      if (at !== null) placeGroup(group, at);
      return { status: 204 };
    },

    'DELETE /api/categories/groups/{id}': (_, query, { id = '' }) => {
      if (fail) return failed;
      const group = groups.find((g) => g.id === id);
      if (!group) return notFound;
      const removal = groupRemoval(group, groups);
      if (inFamily && group.isFamily && query.get('forMe') === 'true') {
        // Hide for me (F-035): with its shown categories, which come back with it
        if ('cannot' in removal && removal.cannot === 'last') return conflict;
        for (const category of shownOf(group)) {
          category.isHidden = true;
          category.hiddenForMe = true;
        }
        group.isHidden = true;
        group.hiddenForMe = true;
        return { json: { removal: 'Hidden' } };
      }
      if ('cannot' in removal) return conflict;
      if (removal.can === 'delete') {
        groups = groups.filter((g) => g.id !== id);
        return { json: { removal: 'Deleted' } };
      }
      group.isHidden = true;
      return { json: { removal: 'Hidden' } };
    },

    'POST /api/categories/groups/{id}/restore': (_, __, { id = '' }) => {
      if (fail) return failed;
      const group = groups.find((g) => g.id === id);
      if (!group) return notFound;
      if (group.hiddenForMe)
        for (const category of group.categories.filter((c) => c.hiddenForMe)) {
          category.isHidden = false;
          category.hiddenForMe = false;
        }
      group.isHidden = false;
      group.hiddenForMe = false;
      return { status: 204 };
    },

    'POST /api/categories/groups/{id}/share': (_, __, { id = '' }) => {
      if (fail) return failed;
      const group = groups.find((g) => g.id === id);
      if (!group) return notFound;
      if (!inFamily) return conflict;
      group.isFamily = true;
      group.isPrivate = false;
      for (const category of shownOf(group)) if (!category.isPrivate) category.isFamily = true;
      return done;
    },

    'POST /api/categories/groups/{id}/make-mine': (_, __, { id = '' }) => {
      if (fail) return failed;
      const group = groups.find((g) => g.id === id);
      if (!group) return notFound;
      group.isFamily = false;
      for (const category of group.categories) category.isFamily = false;
      return done;
    },
  };
}
