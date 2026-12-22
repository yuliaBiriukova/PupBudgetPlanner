import { IconAlertCircle } from '@tabler/icons-react';
import type { ReactNode } from 'react';

/** A mistake under a field, after an alert icon, as in the account form (I-059). */
export function FieldMistake({ children }: { children: ReactNode }) {
  return (
    <>
      <IconAlertCircle size={16} stroke={1.7} aria-hidden />
      <span>{children}</span>
    </>
  );
}
