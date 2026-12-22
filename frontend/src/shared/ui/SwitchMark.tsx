import classes from './SwitchMark.module.css';

/**
 * A switch drawn at the end of a menu row whose whole width is the control (I-058): the row says to a screen reader
 * whether it is on.
 */
export function SwitchMark({ on }: { on: boolean }) {
  return <span className={classes.mark} data-on={on || undefined} aria-hidden="true" />;
}
