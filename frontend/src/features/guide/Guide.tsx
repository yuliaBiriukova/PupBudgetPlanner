import { Button } from '@mantine/core';
import { useMediaQuery, useWindowEvent } from '@mantine/hooks';
import { IconPlus } from '@tabler/icons-react';
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import dial from '../../app/shell/AddDial.module.css';
import { DESKTOP_QUERY, type ShellUser } from '../../app/shell/sections';
import { SIDEBAR } from '../../app/shell/useSidebar';
import { usePopupHistory } from '../../shared/ui/popupHistory';
import classes from './Guide.module.css';
import { GuideSidebarShade, GuideTabs } from './GuideMenu';
import { guidePagesFor, type GuidePage } from './guidePages';
import { GuidePicture } from './GuidePicture';

interface GuideProps {
  user: ShellUser;
  /** One more page, on what the family sees. */
  inFamily: boolean;
  /** Skip, Escape or Back. */
  onEnd: () => void;
  /** The last button: the guide ends and the first account's form opens. */
  onAddAccount: () => void;
}

/**
 * The onboarding guide (F-041): full pages over a new person's app, each with an example made of the app's own parts, a
 * sentence or two, and the app's menu with the place lit and the rest in the shade. On the phone the menu is over Next;
 * on the desktop the app's own sidebar stays in sight. The app under it is inert (SignedInLayout), so the keyboard stays
 * in the guide.
 */
export function Guide({ user, inFamily, onEnd, onAddAccount }: GuideProps) {
  const { t } = useTranslation();
  const isDesktop = useMediaQuery(DESKTOP_QUERY, false, { getInitialValueInEffect: false });
  const [index, setIndex] = useState(0);
  const [sidebarWidth, setSidebarWidth] = useState(0);
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const textId = useId();
  usePopupHistory(true, onEnd);
  useWindowEvent('keydown', (event) => {
    if (event.key === 'Escape') onEnd();
  });

  useEffect(() => {
    dialog.current?.focus();
  }, []);

  const pages = guidePagesFor(inFamily);
  const page = pages[index] ?? 'accounts';
  const last = index === pages.length - 1;
  const go = (to: number) => {
    setIndex(to);
    if (dialog.current) dialog.current.scrollTop = 0;
    // The first page has no Back, so the focus would be lost with the button
    if (to === 0) dialog.current?.focus();
  };

  return (
    <div
      ref={dialog}
      className={classes.guide}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={textId}
      tabIndex={-1}
      data-beside-menu={
        (isDesktop && page === 'family' && sidebarWidth === SIDEBAR.rail) || undefined
      }
      style={{ '--guide-sidebar': `${String(sidebarWidth)}px` } as CSSProperties}
    >
      {isDesktop && <GuideSidebarShade page={page} user={user} onWidth={setSidebarWidth} />}
      <div className={classes.top}>
        <span>{t('guide.step', { step: index + 1, steps: pages.length })}</span>
        <Button variant="quiet" onClick={onEnd}>
          {t('guide.skip')}
        </Button>
      </div>
      <div className={classes.page}>
        <div className={classes.picture} inert>
          <GuidePicture page={page} />
        </div>
        <div className={classes.words} aria-live="polite">
          <h2 id={titleId}>{t(`guide.${page}.title`)}</h2>
          <p id={textId}>
            <PageText page={page} isDesktop={isDesktop} />
          </p>
        </div>
        {!isDesktop && page === 'transactions' && (
          <div className={classes.plus}>
            {t('guide.phone.plus')}
            <span className={dial.toggle} aria-hidden="true">
              <IconPlus size={24} stroke={1.7} />
            </span>
          </div>
        )}
        {!isDesktop && <GuideTabs page={page} />}
        <div className={classes.foot}>
          {index > 0 && (
            <Button
              key="back"
              variant="quiet"
              onClick={() => {
                go(index - 1);
              }}
            >
              {t('guide.back')}
            </Button>
          )}
          <Button
            key="next"
            onClick={() => {
              if (last) onAddAccount();
              else go(index + 1);
            }}
          >
            {last ? t('guide.addAccount') : t('guide.next')}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** What a page says; where the place is another one on the phone, in the phone's words. */
function PageText({ page, isDesktop }: { page: GuidePage; isDesktop: boolean }) {
  const { t } = useTranslation();
  if (!isDesktop && (page === 'transactions' || page === 'reports' || page === 'family'))
    return t(`guide.phone.${page}`);
  return t(`guide.${page}.text`);
}
