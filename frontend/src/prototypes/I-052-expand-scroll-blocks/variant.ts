import { createContext, useContext } from 'react';

/**
 * I-052's three directions for a scrolling block that's too small in the desktop month column: 1 opens it in place (it
 * takes the column, the others fold to their titles), 2 shows the whole list in a sheet over the page, 3 a line you drag
 * to share the column's room otherwise. 'final' is the owner's own: a grab bar at each list's bottom, dragged to make the list
 * taller or shorter or clicked to show all of it; what's under it moves, the others keep their size, and the page scrolls as it did.
 */
export type Variant = 1 | 2 | 3 | 'final';

export const VariantContext = createContext<Variant>(1);

export function useVariant(): Variant {
  return useContext(VariantContext);
}
