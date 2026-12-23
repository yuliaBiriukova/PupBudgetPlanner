import {
  ActionIcon,
  Avatar,
  Menu,
  Tooltip,
  UnstyledButton,
  useComputedColorScheme,
  useMantineColorScheme,
  VisuallyHidden,
} from '@mantine/core';
import {
  IconChevronUp,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconDownload,
  IconLogout,
  IconMoon,
  IconPlus,
} from '@tabler/icons-react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
} from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';
import { WhoseLens } from '../../features/family/WhoseLens';
import { ColorSchemeToggle } from '../../shared/ui/ColorSchemeToggle';
import { cx } from '../../shared/ui/cx';
import { FadingScrollArea } from '../../shared/ui/FadingScrollArea';
import { SwitchMark } from '../../shared/ui/SwitchMark';
import { BrandName, Logo } from './Logo';
import { DAILY_SECTIONS, setupSectionsFor, type ShellUser } from './sections';
import classes from './Sidebar.module.css';
import { SIDEBAR, type SidebarState } from './useSidebar';

interface SidebarProps {
  state: SidebarState;
  user?: ShellUser;
  onAdd: () => void;
  onSignOut?: () => void;
  /** Chrome or Edge can install the app (F-025): "Install the app" over the account row. */
  onInstall?: () => void;
}

/** The width the head row needs to show the whole app name: padding, logo, name and the collapse button. */
function measureHead(head: HTMLElement): number {
  const px = (value: string) => parseFloat(value) || 0;
  const sidebar = getComputedStyle(head.parentElement ?? head);
  const row = getComputedStyle(head);
  const items = Array.from(head.children).filter(
    (el): el is HTMLElement =>
      el instanceof HTMLElement && getComputedStyle(el).position !== 'absolute',
  );
  const content = items.reduce((sum, el) => sum + Math.max(el.offsetWidth, el.scrollWidth), 0);
  return (
    content +
    px(row.columnGap) * (items.length - 1) +
    px(row.paddingLeft) +
    px(row.paddingRight) +
    px(sidebar.paddingLeft) +
    px(sidebar.paddingRight) +
    px(sidebar.borderRightWidth) +
    4
  );
}

/** Shows a tooltip to the right only in the rail, where labels are hidden. */
function RailTip({
  label,
  collapsed,
  children,
}: {
  label: string;
  collapsed: boolean;
  children: ReactElement;
}) {
  return (
    <Tooltip label={label} position="right" offset={10} disabled={!collapsed}>
      {children}
    </Tooltip>
  );
}

interface NameMenuProps {
  user: ShellUser;
  collapsed: boolean;
  onSignOut?: () => void;
}

/**
 * The sidebar's bottom row (I-058): your initial, your name and an arrow that turns. It opens a panel over the list,
 * as wide as the row (to the right in the rail): the dark theme switch, the setup pages and Sign out, its rows in the
 * list's own look. On a setup page the row is marked as the open page.
 */
function NameMenu({ user, collapsed, onSignOut }: NameMenuProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [opened, setOpened] = useState(false);
  const { setColorScheme } = useMantineColorScheme();
  const isDark = useComputedColorScheme('light', { getInitialValueInEffect: true }) === 'dark';
  const setup = setupSectionsFor(user);
  const onSetupPage = setup.some((s) => pathname.startsWith(s.path));

  return (
    <Menu
      opened={opened}
      onChange={setOpened}
      position={collapsed ? 'right-end' : 'top'}
      width={collapsed ? 232 : 'target'}
      offset={6}
      shadow="md"
      classNames={{ dropdown: classes.menu, item: classes.menuItem, divider: classes.navRule }}
    >
      <RailTip label={user.name} collapsed={collapsed && !opened}>
        <Menu.Target>
          <UnstyledButton
            className={cx(classes.link, classes.nameRow)}
            aria-current={onSetupPage && !opened ? 'page' : undefined}
          >
            <Avatar size={32} radius="xl" color="gray" aria-hidden="true">
              {user.name.slice(0, 1)}
            </Avatar>
            <span className={cx(classes.label, classes.nameText)}>{user.name}</span>
            <IconChevronUp
              className={cx(classes.fade, classes.nameArrow)}
              size={18}
              stroke={1.7}
              aria-hidden="true"
            />
          </UnstyledButton>
        </Menu.Target>
      </RailTip>
      <Menu.Dropdown>
        {/* The switch keeps the panel open, so the change can be seen and taken back. Mantine makes every row a
            menuitem, so the switch says whether it is on in words a screen reader reads */}
        <Menu.Item
          closeMenuOnClick={false}
          leftSection={<IconMoon size={20} stroke={1.7} />}
          rightSection={<SwitchMark on={isDark} />}
          onClick={() => {
            setColorScheme(isDark ? 'light' : 'dark');
          }}
        >
          {t('shell.darkTheme')}
          <VisuallyHidden>, {isDark ? t('shell.switchOn') : t('shell.switchOff')}</VisuallyHidden>
        </Menu.Item>
        <Menu.Divider />
        {setup.map(({ id, path, icon: Icon }) => (
          <Menu.Item
            key={id}
            component={NavLink}
            to={path}
            leftSection={<Icon size={20} stroke={1.7} />}
          >
            {t(`nav.${id}`)}
          </Menu.Item>
        ))}
        <Menu.Divider />
        <Menu.Item leftSection={<IconLogout size={20} stroke={1.7} />} onClick={onSignOut}>
          {t('shell.signOut')}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

/**
 * The desktop sidebar. Collapses to a 72 px icon rail with the button next to the logo; in the rail the logo
 * itself is the expand button. Its right edge can be dragged (or moved with ← → and Enter) to resize it.
 */
export function Sidebar({ state, user, onAdd, onSignOut, onInstall }: SidebarProps) {
  const { t } = useTranslation();
  const headRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLButtonElement>(null);
  const collapseRef = useRef<HTMLButtonElement>(null);
  const focusAfterToggle = useRef(false);
  const { collapsed, setMinWidth } = state;

  // The minimum width fits the whole app name in the loaded display font
  useLayoutEffect(() => {
    const measure = () => {
      if (headRef.current) setMinWidth(measureHead(headRef.current));
    };
    measure();
    // jsdom has no font loading API
    if ('fonts' in document) void document.fonts.ready.then(measure);
  }, [setMinWidth]);

  // The clicked button disappears; focus moves to the one that replaces it
  useEffect(() => {
    if (!focusAfterToggle.current) return;
    focusAfterToggle.current = false;
    (collapsed ? logoRef : collapseRef).current?.focus();
  }, [collapsed]);

  const toggle = () => {
    focusAfterToggle.current = true;
    state.toggle();
  };

  const startResize = (event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const handle = event.currentTarget;
    const left = (handle.parentElement ?? handle).getBoundingClientRect().left;
    handle.setPointerCapture(event.pointerId);
    state.setResizing(true);
    const move = (e: globalThis.PointerEvent) => {
      state.dragTo(e.clientX - left);
    };
    const end = () => {
      state.setResizing(false);
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  };

  const resizeWithKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      state.step(event.key === 'ArrowLeft' ? 'narrower' : 'wider');
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      state.toggle();
    }
  };

  return (
    <aside
      className={classes.sidebar}
      data-collapsed={collapsed || undefined}
      aria-label={t('shell.sidebar')}
    >
      <div className={classes.head} ref={headRef}>
        <RailTip label={t('shell.expandSidebar')} collapsed={collapsed}>
          <UnstyledButton
            ref={logoRef}
            className={classes.logoButton}
            inert={!collapsed}
            aria-label={t('shell.expandSidebar')}
            onClick={toggle}
          >
            <Logo />
            <IconLayoutSidebarLeftExpand className={classes.expandIcon} size={20} stroke={1.7} />
          </UnstyledButton>
        </RailTip>
        <BrandName className={cx(classes.label, classes.name)} />
        <ActionIcon
          ref={collapseRef}
          className={cx(classes.collapseButton, classes.fade)}
          variant="subtle"
          color="gray"
          aria-label={t('shell.collapseSidebar')}
          onClick={toggle}
        >
          <IconLayoutSidebarLeftCollapse size={20} stroke={1.7} />
        </ActionIcon>
      </div>

      <RailTip label={t('shell.addTransaction')} collapsed={collapsed}>
        <UnstyledButton className={classes.add} onClick={onAdd}>
          <IconPlus size={20} stroke={1.7} />
          <span className={classes.label}>{t('shell.addTransaction')}</span>
        </UnstyledButton>
      </RailTip>

      {/* Whose money the pages show (F-024): only in a family with someone else in it */}
      <WhoseLens place="sidebar" collapsed={collapsed} />

      {/* In a low window the sections scroll between the Add button and the account row (I-004) */}
      <FadingScrollArea className={classes.navScroll}>
        <nav className={classes.nav} aria-label={t('nav.main')}>
          {DAILY_SECTIONS.map(({ id, path, icon: Icon }) => (
            <RailTip key={id} label={t(`nav.${id}`)} collapsed={collapsed}>
              <UnstyledButton component={NavLink} to={path} className={classes.link}>
                <Icon size={20} stroke={1.7} />
                <span className={classes.label}>{t(`nav.${id}`)}</span>
              </UnstyledButton>
            </RailTip>
          ))}
        </nav>
      </FadingScrollArea>

      {onInstall && (
        <RailTip label={t('pwa.install.title')} collapsed={collapsed}>
          <UnstyledButton className={classes.link} onClick={onInstall}>
            <IconDownload size={20} stroke={1.7} />
            <span className={classes.label}>{t('pwa.install.title')}</span>
          </UnstyledButton>
        </RailTip>
      )}

      {/* Your name opens the theme switch, the setup pages and Sign out (I-058) */}
      <div className={classes.foot}>
        {user ? (
          <NameMenu user={user} collapsed={collapsed} onSignOut={onSignOut} />
        ) : (
          <ColorSchemeToggle className={classes.fade} />
        )}
      </div>

      <div
        className={classes.resize}
        data-active={state.resizing || undefined}
        role="separator"
        aria-orientation="vertical"
        aria-label={t('shell.resizeSidebar')}
        aria-valuemin={state.minWidth}
        aria-valuemax={SIDEBAR.max}
        aria-valuenow={collapsed ? SIDEBAR.rail : state.width}
        aria-valuetext={
          collapsed ? t('shell.collapsed') : t('shell.widthPixels', { width: state.width })
        }
        title={t('shell.resizeHint')}
        tabIndex={0}
        onPointerDown={startResize}
        onDoubleClick={state.toggle}
        onKeyDown={resizeWithKeys}
      />
    </aside>
  );
}
