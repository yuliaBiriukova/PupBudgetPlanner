// What every design prototype on the Fafytib canvas is drawn inside (I-055): the app's own CSS, fonts, i18n and
// providers, as `preview.tsx` gives every story, in the theme the canvas asks for, with fake data only (no server,
// no sign-in). A prototype that needs the fake API wraps itself in `MockFetch`, as the screen stories do.
// From Fafytib Design → Guide/templates.
// First, before any of the app's code: the canvas's page has no web origin
import './fafytib-no-origin';
import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@mantine/charts/styles.css';
import '@mantine/notifications/styles.css';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/500.css';
import '@fontsource/unbounded/300.css';
import '../src/shared/i18n/i18n';

import type { ReactNode } from 'react';
import { AppProviders } from '../src/app/AppProviders';
import { ColorSchemeSync } from './ColorSchemeSync';

interface StageProps {
  theme: 'light' | 'dark';
  app?: unknown;
  children: ReactNode;
}

export default function Stage({ theme, children }: StageProps) {
  return (
    <AppProviders>
      <ColorSchemeSync colorScheme={theme}>{children}</ColorSchemeSync>
    </AppProviders>
  );
}
