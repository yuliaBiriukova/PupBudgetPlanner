import {
  IconChartBar,
  IconChartDonut3,
  IconListTree,
  IconPigMoney,
  IconReceipt,
  IconReceiptTax,
  IconSettings,
  IconUserShield,
  IconUsers,
  IconWallet,
  type Icon,
} from '@tabler/icons-react';

export type SectionId =
  | 'transactions'
  | 'budget'
  | 'jars'
  | 'accounts'
  | 'taxes'
  | 'reports'
  | 'categories'
  | 'family'
  | 'settings'
  | 'people';

export interface Section {
  id: SectionId;
  path: `/${SectionId}`;
  icon: Icon;
}

/**
 * The daily pages, in the sidebar's list order (I-058): the phone's tab bar has the first three, More the rest.
 */
export const DAILY_SECTIONS: readonly Section[] = [
  { id: 'transactions', path: '/transactions', icon: IconReceipt },
  { id: 'budget', path: '/budget', icon: IconChartDonut3 },
  { id: 'accounts', path: '/accounts', icon: IconWallet },
  // Saving jars (F-034)
  { id: 'jars', path: '/jars', icon: IconPigMoney },
  { id: 'reports', path: '/reports', icon: IconChartBar },
  // Taxes (F-039)
  { id: 'taxes', path: '/taxes', icon: IconReceiptTax },
];

/** The setup pages: on the desktop in the menu under your name, on the phone under More after a line (I-058). */
const SETUP_SECTIONS: readonly Section[] = [
  { id: 'categories', path: '/categories', icon: IconListTree },
  { id: 'family', path: '/family', icon: IconUsers },
  // Only the admin sees People (F-028)
  { id: 'people', path: '/people', icon: IconUserShield },
  // Settings last (owner, I-058)
  { id: 'settings', path: '/settings', icon: IconSettings },
];

/** The setup pages this person sees: People only for the admin. */
export function setupSectionsFor(user?: ShellUser): readonly Section[] {
  return user?.isAdmin ? SETUP_SECTIONS : SETUP_SECTIONS.filter((s) => s.id !== 'people');
}

/** Matches Mantine's `sm` breakpoint: the sidebar from here up, the tab bar below. */
export const DESKTOP_QUERY = '(min-width: 48em)';

/**
 * The phone tab bar: Transactions, Budget and Accounts, then More (I-058). A fifth place in the bar would cut
 * "Transactions" short at 375 px (F-033).
 */
export const TAB_SECTIONS = DAILY_SECTIONS.slice(0, 3);
/** The daily pages under More on the phone, before the setup pages. */
export const MORE_DAILY_SECTIONS = DAILY_SECTIONS.slice(3);

/** The signed-in person shown in the shell; sign-in arrives in F-011, until then there is none. */
export interface ShellUser {
  name: string;
  email: string;
  /** The admin also sees People (F-028). */
  isAdmin?: boolean;
}
