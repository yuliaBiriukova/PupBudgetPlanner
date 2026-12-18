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

/** The app's sections in navigation order (the sidebar's). */
export const SECTIONS: readonly Section[] = [
  { id: 'transactions', path: '/transactions', icon: IconReceipt },
  { id: 'budget', path: '/budget', icon: IconChartDonut3 },
  // Saving jars (F-034): after Budget, under More on the phone too
  { id: 'jars', path: '/jars', icon: IconPigMoney },
  { id: 'accounts', path: '/accounts', icon: IconWallet },
  // Taxes (F-039): a page of its own after Accounts, under More on the phone (owner, 2026-12-15)
  { id: 'taxes', path: '/taxes', icon: IconReceiptTax },
  { id: 'reports', path: '/reports', icon: IconChartBar },
  { id: 'categories', path: '/categories', icon: IconListTree },
  { id: 'family', path: '/family', icon: IconUsers },
  { id: 'settings', path: '/settings', icon: IconSettings },
];

/** Matches Mantine's `sm` breakpoint: the sidebar from here up, the tab bar below. */
export const DESKTOP_QUERY = '(min-width: 48em)';

/** Only the admin sees these, under a line after the others (F-028). */
export const ADMIN_SECTIONS: readonly Section[] = [
  { id: 'people', path: '/people', icon: IconUserShield },
];

/**
 * The phone tab bar: Transactions, Accounts and Reports. Budget is the first row under More (F-033): a fifth place in
 * the bar would cut "Transactions" short at 375 px.
 */
const IN_TABS: readonly SectionId[] = ['transactions', 'accounts', 'reports'];
export const TAB_SECTIONS = SECTIONS.filter((s) => IN_TABS.includes(s.id));
export const MORE_SECTIONS = SECTIONS.filter((s) => !IN_TABS.includes(s.id));

/** The sections under More on the phone for this person: the admin's come last. */
export function moreSectionsFor(user?: ShellUser): readonly Section[] {
  return user?.isAdmin ? [...MORE_SECTIONS, ...ADMIN_SECTIONS] : MORE_SECTIONS;
}

/** The signed-in person shown in the shell; sign-in arrives in F-011, until then there is none. */
export interface ShellUser {
  name: string;
  email: string;
  /** The admin also sees People (F-028). */
  isAdmin?: boolean;
}
