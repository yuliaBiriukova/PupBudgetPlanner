/** The least a list keeps when its arrow is dragged up: its title and a row. */
export const LEAST_ROW_PX = 44;

/** A list's height now, and the least and most its arrow can make it (a row, all its rows). */
export function roomOf(section: HTMLElement | null) {
  const viewport = section?.querySelector<HTMLElement>('.mantine-ScrollArea-viewport');
  if (!section || !viewport) return null;
  const height = section.getBoundingClientRect().height;
  const chrome = height - viewport.clientHeight;
  const floor = parseFloat(getComputedStyle(section).minHeight) || 0;
  return {
    height,
    least: Math.max(floor, chrome + Math.min(viewport.scrollHeight, LEAST_ROW_PX)),
    most: Math.max(floor, chrome + viewport.scrollHeight),
  };
}
