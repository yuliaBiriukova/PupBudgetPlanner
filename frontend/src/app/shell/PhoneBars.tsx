import {
  ActionIcon,
  Avatar,
  Divider,
  UnstyledButton,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import { IconDots, IconLogout, IconMoon } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useLocation } from 'react-router';
import { useWhose } from '../../features/family/whose';
import { WhoseLens } from '../../features/family/WhoseLens';
import { BottomSheet } from '../../shared/ui/BottomSheet';
import { InstallMoreRow } from '../pwa/InstallParts';
import { ColorSchemeToggle } from '../../shared/ui/ColorSchemeToggle';
import { SwitchMark } from '../../shared/ui/SwitchMark';
import { Brand } from './Logo';
import classes from './PhoneBars.module.css';
import {
  MORE_DAILY_SECTIONS,
  setupSectionsFor,
  TAB_SECTIONS,
  type Section,
  type ShellUser,
} from './sections';

/**
 * Phone top bar: logo and name, the theme switch and the avatar (a link to Settings). In a family the lens of whose
 * money takes the theme switch's place (F-024); More keeps the theme.
 */
export function TopBar({ user }: { user?: ShellUser }) {
  const { t } = useTranslation();
  const { lens } = useWhose();

  return (
    <header className={classes.top}>
      <span className={classes.topBrand}>
        <Brand />
      </span>
      {lens ? <WhoseLens place="top" /> : <ColorSchemeToggle />}
      {user && (
        <ActionIcon
          component={Link}
          to="/settings"
          variant="subtle"
          color="gray"
          aria-label={t('nav.settings')}
        >
          <Avatar size={32} radius="xl" color="gray" aria-hidden="true">
            {user.name.slice(0, 1)}
          </Avatar>
        </ActionIcon>
      )}
    </header>
  );
}

interface TabBarProps {
  onMore: () => void;
  /** The admin's People counts as one of More's sections. */
  user?: ShellUser;
}

/** The pages under More: the other daily pages, then the setup pages (I-058). */
function moreSectionsFor(user?: ShellUser): readonly Section[] {
  return [...MORE_DAILY_SECTIONS, ...setupSectionsFor(user)];
}

/**
 * Phone tab bar: Transactions, Budget, Accounts and More (I-058) sharing the width, each named under its icon; the open one in
 * the accent with its name in medium weight, no pill behind it. Add floats above it (`AddDial`, I-030).
 */
export function TabBar({ onMore, user }: TabBarProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const inMore = moreSectionsFor(user).some((s) => pathname.startsWith(s.path));

  return (
    <nav className={classes.tabs} aria-label={t('nav.main')}>
      {TAB_SECTIONS.map(({ id, path, icon: Icon }) => (
        <NavLink key={id} to={path} className={classes.tab}>
          <Icon size={24} stroke={1.7} />
          <span className={classes.tabLabel}>{t(`nav.${id}`)}</span>
        </NavLink>
      ))}
      <UnstyledButton
        className={classes.tab}
        data-active={inMore || undefined}
        aria-haspopup="dialog"
        onClick={onMore}
      >
        <IconDots size={24} stroke={1.7} />
        <span className={classes.tabLabel}>{t('nav.more')}</span>
      </UnstyledButton>
    </nav>
  );
}

interface MoreSheetProps {
  opened: boolean;
  onClose: () => void;
  user?: ShellUser;
  onSignOut?: () => void;
  /** The app can be installed and its card is gone (F-025): "Install the app" first. */
  onInstall?: () => void;
}

/**
 * Phone bottom sheet: the daily pages that don't fit the tab bar, a line, the setup pages, a line, the theme switch and
 * sign-out (I-058, in the sidebar's order).
 */
export function MoreSheet({ opened, onClose, user, onSignOut, onInstall }: MoreSheetProps) {
  const { t } = useTranslation();
  const { setColorScheme } = useMantineColorScheme();
  const isDark = useComputedColorScheme('light', { getInitialValueInEffect: true }) === 'dark';
  // replace: the section takes the sheet's history step, so Back from it goes to the page under the sheet (I-015)
  const row = ({ id, path, icon: Icon }: Section) => (
    <NavLink key={id} to={path} replace className={classes.menuItem} onClick={onClose}>
      <Icon size={20} stroke={1.7} />
      {t(`nav.${id}`)}
    </NavLink>
  );

  return (
    <BottomSheet opened={opened} onClose={onClose} title={t('nav.more')} hideTitle>
      {onInstall && (
        <InstallMoreRow
          onClick={() => {
            onClose();
            onInstall();
          }}
        />
      )}
      {MORE_DAILY_SECTIONS.map(row)}
      <Divider className={classes.rule} />
      {setupSectionsFor(user).map(row)}
      <Divider className={classes.rule} />
      {/* The same switch as in the desktop's menu under your name; the sheet stays open */}
      <UnstyledButton
        className={classes.menuItem}
        role="switch"
        aria-checked={isDark}
        onClick={() => {
          setColorScheme(isDark ? 'light' : 'dark');
        }}
      >
        <IconMoon size={20} stroke={1.7} />
        <span className={classes.menuLabel}>{t('shell.darkTheme')}</span>
        <SwitchMark on={isDark} />
      </UnstyledButton>
      {user && (
        <UnstyledButton
          className={classes.menuItem}
          onClick={() => {
            onClose();
            onSignOut?.();
          }}
        >
          <IconLogout size={20} stroke={1.7} />
          {t('shell.signOut')}
        </UnstyledButton>
      )}
    </BottomSheet>
  );
}
