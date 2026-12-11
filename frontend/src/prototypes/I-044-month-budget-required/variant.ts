import { createContext, useContext } from 'react';

/**
 * I-044's three directions: 1 asked on the page (Start empty opens the field in place), 2 a sheet of its own (Start
 * empty opens a dialog; the income as a second bar on the slip), 3 earn first (the page asks what you expect to earn
 * before anything else; the slip leads with it).
 */
export type Variant = 1 | 2 | 3 | 4;

/** The final prototype (owner, 2026-12-11): variant 2's sheet with variant 1's line on the slip. */
export const FINAL: Variant = 4;

export interface Prototype {
  variant: Variant;
  /** Last month's budget, which Start from … copies. */
  lastTotal: number;
}

export const PrototypeContext = createContext<Prototype>({ variant: 1, lastTotal: 50_000 });

export function usePrototype(): Prototype {
  return useContext(PrototypeContext);
}
