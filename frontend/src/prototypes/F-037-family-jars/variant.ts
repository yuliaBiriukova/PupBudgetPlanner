import { createContext, useContext } from 'react';

/** F-037's three directions: 1 layers in the glass, 2 two shelves, 3 your part, the family's in the lens. */
export type Variant = 1 | 2 | 3;

export const VariantContext = createContext<Variant>(1);

export function useVariant(): Variant {
  return useContext(VariantContext);
}
