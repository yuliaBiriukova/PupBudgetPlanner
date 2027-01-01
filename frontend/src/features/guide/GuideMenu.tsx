import { Menu, useComputedColorScheme } from '@mantine/core';
import { IconDots, IconLogout, IconMoon } from '@tabler/icons-react';
import { useLayoutEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import tabs from '../../app/shell/PhoneBars.module.css';
import { setupSectionsFor, TAB_SECTIONS, type ShellUser } from '../../app/shell/sections';
import side from '../../app/shell/Sidebar.module.css';
import { SIDEBAR } from '../../app/shell/useSidebar';
import { cx } from '../../shared/ui/cx';
import { SwitchMark } from '../../shared/ui/SwitchMark';
import classes from './Guide.module.css';
import type { GuidePage } from './guidePages';

/**
 * The phone's tab bar as a picture (F-041): the place a page of the guide is about is lit, the others are in the shade.
 * A page that isn't in the bar lights More.
 */
export function GuideTabs({ page }: { page: GuidePage }) {
  const { t } = useTranslation();
  const inMore = !TAB_SECTIONS.some(({ id }) => id === page);

  return (
    <div className={classes.menu} data-testid="guide-tabs" inert>
      <div className={tabs.tabs}>
        {TAB_SECTIONS.map(({ id, icon: Icon }) => (
          <div key={id} className={tabs.tab} data-active={id === page || undefined}>
            <Icon size={24} stroke={1.7} />
            <span className={tabs.tabLabel}>{t(`nav.${id}`)}</span>
          </div>
        ))}
        <div className={tabs.tab} data-active={inMore || undefined}>
          <IconDots size={24} stroke={1.7} />
          <span className={tabs.tabLabel}>{t('nav.more')}</span>
        </div>
      </div>
    </div>
  );
}

/** Around Add transaction, which fills its row: how much larger the lit row is than the button. */
const ROW_EDGE = 6;

/** What is lit in the sidebar for a page: its row (your name's for the family), and Add transaction with Transactions. */
function litParts(sidebar: Element, page: GuidePage): Element[] {
  if (page === 'family') return Array.from(sidebar.getElementsByClassName(side.nameRow ?? ''));
  const row = Array.from(sidebar.querySelectorAll(`a[href="/${page}"]`));
  return page === 'transactions'
    ? [...row, ...Array.from(sidebar.getElementsByClassName(side.add ?? ''))]
    : row;
}

/** A rounded box as a piece of an SVG path. */
function roundedBox(box: DOMRect, edge: number, corner: number): string {
  const width = box.width + 2 * edge;
  const height = box.height + 2 * edge;
  const c = Math.min(corner, height / 2, width / 2);
  const [w, h] = [width - 2 * c, height - 2 * c].map(String);
  const turn = (x: number, y: number) =>
    `a${String(c)} ${String(c)} 0 0 1 ${String(x)} ${String(y)}`;
  return (
    `M${String(box.left - edge + c)} ${String(box.top - edge)}` +
    `h${w ?? ''}${turn(c, c)}v${h ?? ''}${turn(-c, c)}h-${w ?? ''}${turn(-c, -c)}v-${h ?? ''}${turn(c, -c)}z`
  );
}

interface Measured {
  /** The whole sidebar with a hole over each lit part. */
  shade: string;
  width: number;
  /** Your name's row, for the menu over it. */
  name: DOMRect | undefined;
}

function measure(sidebar: Element, page: GuidePage): Measured {
  const { width } = sidebar.getBoundingClientRect();
  // Every lit part has the corners of the list's rows, the pill of Add transaction too (the owner, round 17)
  const row = sidebar.querySelector('a');
  const corner = row ? parseFloat(getComputedStyle(row).borderRadius) || 0 : 0;
  const holes = litParts(sidebar, page).map((part) =>
    roundedBox(
      part.getBoundingClientRect(),
      part.classList.contains(side.add ?? '') ? ROW_EDGE : 0,
      corner,
    ),
  );
  return {
    shade: `M0 0H${String(width)}V${String(window.innerHeight)}H0z${holes.join('')}`,
    width,
    name: sidebar.getElementsByClassName(side.nameRow ?? '')[0]?.getBoundingClientRect(),
  };
}

/**
 * The shade over the app's own sidebar (F-041), which stays in sight beside the guide: the place a page is about is
 * lit. For the family the menu under your name is drawn open, as it opens in the app. `onWidth` says where the guide
 * starts.
 */
export function GuideSidebarShade({
  page,
  user,
  onWidth,
}: {
  page: GuidePage;
  user: ShellUser;
  onWidth: (width: number) => void;
}) {
  const [measured, setMeasured] = useState<Measured>();

  useLayoutEffect(() => {
    const sidebar = document.getElementsByClassName(side.sidebar ?? '')[0];
    if (!sidebar) return;
    // In a low window the row may be scrolled out of the list
    for (const part of litParts(sidebar, page)) part.scrollIntoView({ block: 'nearest' });
    const update = () => {
      const next = measure(sidebar, page);
      setMeasured(next);
      onWidth(next.width);
    };
    update();
    // The list takes the room left by the rest (the family's switch comes a moment later), so its size tells of them
    const observer = new ResizeObserver(update);
    observer.observe(sidebar);
    for (const list of Array.from(sidebar.getElementsByClassName(side.navScroll ?? '')))
      observer.observe(list);
    return () => {
      observer.disconnect();
    };
  }, [page, onWidth]);

  if (!measured) return null;
  return (
    <>
      <svg className={classes.shade} width={measured.width} aria-hidden="true">
        <path d={measured.shade} fillRule="evenodd" />
      </svg>
      {page === 'family' && measured.name && <NameMenuPicture row={measured.name} user={user} />}
    </>
  );
}

/** The menu under your name, open over its row as in the app (Sidebar.tsx), with Family lit. */
function NameMenuPicture({ row, user }: { row: DOMRect; user: ShellUser }) {
  const { t } = useTranslation();
  const isDark = useComputedColorScheme('light', { getInitialValueInEffect: true }) === 'dark';
  const rail = row.width < SIDEBAR.rail;
  const { left, top, width, height } = row;

  return (
    <div data-testid="guide-name-menu" inert>
      <Menu
        opened
        trapFocus={false}
        withinPortal={false}
        floatingStrategy="fixed"
        position={rail ? 'right-end' : 'top'}
        width={rail ? 232 : 'target'}
        offset={6}
        transitionProps={{ duration: 0 }}
        classNames={{
          dropdown: cx(side.menu, classes.nameMenu),
          item: side.menuItem,
          divider: side.navRule,
        }}
      >
        <Menu.Target>
          <div style={{ position: 'fixed', left, top, width, height }} />
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            leftSection={<IconMoon size={20} stroke={1.7} />}
            rightSection={<SwitchMark on={isDark} />}
          >
            {t('shell.darkTheme')}
          </Menu.Item>
          <Menu.Divider />
          {setupSectionsFor(user).map(({ id, icon: Icon }) => (
            <Menu.Item
              key={id}
              data-lit={id === 'family' || undefined}
              leftSection={<Icon size={20} stroke={1.7} />}
            >
              {t(`nav.${id}`)}
            </Menu.Item>
          ))}
          <Menu.Divider />
          <Menu.Item leftSection={<IconLogout size={20} stroke={1.7} />}>
            {t('shell.signOut')}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </div>
  );
}
