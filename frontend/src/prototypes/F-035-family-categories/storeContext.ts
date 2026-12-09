import { createContext, useContext } from 'react';
import type { CategoryKind } from '../../features/categories/categoriesApi';
import type { Hidden, ProtoGroup, Share } from './data';
import type { Variant } from './rules';

export interface Store {
  variant: Variant;
  /** Olena is in a family; without one the page is as today. */
  inFamily: boolean;
  groups: ProtoGroup[];
  /** The note after joining a family, until it's closed. */
  joined: boolean;
  closeJoined: () => void;
  saveCategory: (change: {
    id?: string;
    groupId: string;
    name: string;
    place: number;
    share: Share;
  }) => void;
  setCategoryShare: (id: string, share: Share) => void;
  /** Hides it for you or for everyone; one nobody has used is deleted (for everyone when Family). */
  removeCategory: (id: string, hidden: Hidden) => 'Deleted' | 'Hidden';
  showCategory: (id: string) => void;
  saveGroup: (change: {
    id?: string;
    kind: CategoryKind;
    name: string;
    place: number;
    share: Share;
  }) => void;
  setGroupShare: (id: string, share: Share) => void;
  removeGroup: (id: string, hidden: Hidden) => 'Deleted' | 'Hidden';
  showGroup: (id: string) => void;
}

export const StoreContext = createContext<Store | null>(null);

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error('No F-035 prototype store');
  return store;
}
