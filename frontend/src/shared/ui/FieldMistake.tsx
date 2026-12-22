import { IconAlertCircle } from '@tabler/icons-react';
import type { ReactNode } from 'react';

/** A mistake under a field, for the field's `error`: the alert icon and the words. The theme styles it (I-035). */
export function FieldMistake({ children }: { children: ReactNode }) {
  return (
    <>
      <IconAlertCircle size={16} stroke={1.7} aria-hidden />
      <span>{children}</span>
    </>
  );
}
