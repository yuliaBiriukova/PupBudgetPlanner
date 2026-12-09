import { useState, type ReactNode } from 'react';
import { startingSet, type ProtoCategory, type ProtoGroup, type Share } from './data';
import { findCategory, hiddenOf, shownOf, type Variant } from './rules';
import { StoreContext, type Store } from './storeContext';

let next = 1;

/** Keeps every change while the story is shown, with the agreed rules of Q-016. */
export function StoreProvider({
  variant,
  inFamily,
  joined: startJoined,
  children,
}: {
  variant: Variant;
  inFamily: boolean;
  joined: boolean;
  children: ReactNode;
}) {
  const [groups, setGroups] = useState(() => startingSet({ joined: inFamily && startJoined }));
  const [joined, setJoined] = useState(inFamily && startJoined);

  const change = (apply: (draft: ProtoGroup[]) => unknown) => {
    setGroups((current) => {
      const draft = structuredClone(current);
      const result = apply(draft);
      return Array.isArray(result) ? (result as ProtoGroup[]) : draft;
    });
  };
  /** A shown category at a place among its group's shown ones, the hidden ones after them. */
  const place = (group: ProtoGroup, category: ProtoCategory, at: number) => {
    const shown = shownOf(group).filter((c) => c.id !== category.id);
    shown.splice(Math.min(at, shown.length), 0, category);
    group.categories = [...shown, ...hiddenOf(group).filter((c) => c.id !== category.id)];
  };

  const store: Store = {
    variant,
    inFamily,
    groups,
    joined,
    closeJoined: () => {
      setJoined(false);
      change((draft) => {
        for (const g of draft) for (const c of g.categories) c.isNew = false;
      });
    },
    saveCategory: ({ id, groupId, name, place: at, share }) => {
      change((draft) => {
        const group = draft.find((g) => g.id === groupId);
        if (!group) return;
        const found = id ? findCategory(draft, id) : undefined;
        const category: ProtoCategory = found?.category ?? {
          id: `new-${String(next++)}`,
          name,
          share,
          count: 0,
          othersCount: 0,
          isPrivate: false,
        };
        category.name = name;
        if (found && found.category.share !== share) {
          category.share = share;
          if (share === 'Family') category.isPrivate = false;
        }
        // A Family category needs its group in the others' sets too
        if (share === 'Family') group.share = 'Family';
        if (found && found.group.id !== group.id)
          found.group.categories = found.group.categories.filter((c) => c.id !== category.id);
        place(group, category, at);
      });
    },
    setCategoryShare: (id, share) => {
      change((draft) => {
        const found = findCategory(draft, id);
        if (!found) return;
        found.category.share = share;
        if (share === 'Family') {
          found.category.isPrivate = false;
          // Sharing a category of a Mine group shares the group too: the others need it
          found.group.share = 'Family';
        }
      });
    },
    removeCategory: (id, hidden) => {
      const found = findCategory(groups, id);
      const used =
        !!found &&
        (found.category.count > 0 || (hidden === 'everyone' && found.category.othersCount > 0));
      const removal = hidden === 'me' || used ? 'Hidden' : 'Deleted';
      change((draft) => {
        const at = findCategory(draft, id);
        if (!at) return;
        at.group.categories = at.group.categories.filter((c) => c.id !== id);
        if (removal === 'Hidden') at.group.categories.push({ ...at.category, hidden });
      });
      return removal;
    },
    showCategory: (id) => {
      change((draft) => {
        const found = findCategory(draft, id);
        if (!found) return;
        delete found.category.hidden;
        delete found.group.hidden;
        place(found.group, found.category, shownOf(found.group).length);
      });
    },
    saveGroup: ({ id, kind, name, place: at, share }) => {
      change((draft) => {
        const group: ProtoGroup = (id ? draft.find((g) => g.id === id) : undefined) ?? {
          id: `new-group-${String(next++)}`,
          name,
          kind,
          share,
          categories: [],
        };
        group.name = name;
        if (id && group.share !== share) applyGroupShare(group, share);
        const rest = draft.filter((g) => g.id !== group.id);
        const shown = rest.filter((g) => g.kind === group.kind && !g.hidden);
        const before = shown[at];
        const index = before
          ? rest.indexOf(before)
          : rest.findLastIndex((g) => g.kind === 'Income' || group.kind === 'Expense') + 1;
        rest.splice(index, 0, group);
        return rest;
      });
    },
    setGroupShare: (id, share) => {
      change((draft) => {
        const group = draft.find((g) => g.id === id);
        if (group) applyGroupShare(group, share);
      });
    },
    removeGroup: (id, hidden) => {
      const group = groups.find((g) => g.id === id);
      const removal = hidden === 'me' || (group?.categories.length ?? 0) > 0 ? 'Hidden' : 'Deleted';
      change((draft) => {
        if (removal === 'Deleted') return draft.filter((g) => g.id !== id);
        const at = draft.find((g) => g.id === id);
        if (at) at.hidden = hidden;
      });
      return removal;
    },
    showGroup: (id) => {
      change((draft) => {
        const group = draft.find((g) => g.id === id);
        if (group) delete group.hidden;
      });
    },
  };

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

/**
 * Sharing a group shares its categories but the private ones; making it Mine makes all of it Mine (the others keep
 * their copies as theirs).
 */
function applyGroupShare(group: ProtoGroup, share: Share) {
  group.share = share;
  for (const category of group.categories)
    if (share === 'Mine' || !category.isPrivate) category.share = share;
}
