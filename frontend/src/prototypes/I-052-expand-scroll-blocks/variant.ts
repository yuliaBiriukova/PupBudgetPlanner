import { createContext, useContext } from 'react';

/**
 * I-052's three directions for a scrolling block that's too small in the desktop month column: 1 opens it in place (it
 * takes the column, the others fold to their titles), 2 shows the whole list in a sheet over the page, 3 a line you drag
 * to share the column's room otherwise.
 */
export type Variant = 1 | 2 | 3;

export const VariantContext = createContext<Variant>(1);

export function useVariant(): Variant {
  return useContext(VariantContext);
}
