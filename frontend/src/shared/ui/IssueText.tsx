import type { ReactNode } from 'react';
import { cx } from './cx';
import { FieldMistake } from './FieldMistake';
import classes from './Mistake.module.css';

/** A message that stops a save, on a line of its own: a field's mistake look, said by screen readers (I-035). */
export function IssueText({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cx(classes.mistake, className)} role="alert">
      <FieldMistake>{children}</FieldMistake>
    </p>
  );
}
