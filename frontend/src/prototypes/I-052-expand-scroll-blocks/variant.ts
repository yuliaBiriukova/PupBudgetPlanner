import { createContext, useContext } from 'react';

/**
 * I-052's three directions for a scrolling block that's too small in the desktop month column: 1 opens it in place (it
 * takes the column, the others fold to their titles), 2 shows the whole list in a sheet over the page, 3 a line you drag
 * to share the column's room otherwise. 'final' is the owner's pick: variant 1, but the opened list grows to its whole length
 * and the others keep their size (the column then scrolls with the page).
 */
export type Variant = 1 | 2 | 3 | 'final';

export const VariantContext = createContext<Variant>(1);

export function useVariant(): Variant {
  return useContext(VariantContext);
}
