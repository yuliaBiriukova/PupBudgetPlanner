/** The least a list keeps when its grab bar is dragged up: its title and a row (I-052). */
export const LEAST_ROW_PX = 44;

/** A list's height now, and the least and most its grab bar can make it: its title and a row, all its rows (I-052). */
export interface ListRoom {
  height: number;
  least: number;
  most: number;
}

/**
 * The room of a block whose list scrolls in a `FadingScrollArea` (I-052): its height, and the heights with one row and
 * with every row showing, the rest of the block (its title, the plan's bar) as it is. A CSS min-height is the least.
 */
export function listRoomOf(block: HTMLElement | null): ListRoom | null {
  const viewport = block?.querySelector<HTMLElement>('.mantine-ScrollArea-viewport');
  if (!block || !viewport) return null;
  const height = block.getBoundingClientRect().height;
  const rest = height - viewport.clientHeight;
  const floor = parseFloat(getComputedStyle(block).minHeight) || 0;
  return {
    height,
    least: Math.max(floor, rest + Math.min(viewport.scrollHeight, LEAST_ROW_PX)),
    most: Math.max(floor, rest + viewport.scrollHeight),
  };
}
