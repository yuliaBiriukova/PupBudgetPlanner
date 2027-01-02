import { Button, Skeleton, Title, UnstyledButton, VisuallyHidden } from '@mantine/core';
import {
  IconAlertCircle,
  IconCheck,
  IconPlus,
  IconReceiptTax,
  IconRefresh,
} from '@tabler/icons-react';
import taxes from '../taxes/Taxes.module.css';
import { notifications } from '@mantine/notifications';
import { useQuery } from '@tanstack/react-query';
import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { formatMoney } from '../../shared/format/money';
import { cx } from '../../shared/ui/cx';
import { accountsQuery, accountsTotalQueryOf } from '../accounts/accountsApi';
import tx from '../transactions/TransactionsPage.module.css';
import { JarMoney } from './JarMoney';
import { useGoalText } from './jarTexts';
import { FamilyWith } from './FamilyJarParts';
import { JAR_ICONS, jarStyle, layersOf, reached } from './jars';
import { jarsQuery, useReorderJars, type Jar } from './jarsApi';
import classes from './Jars.module.css';
import { useJarDialogs } from './useJarDialogs';
import { useShelfDrag } from './useShelfDrag';

/**
 * The Jars page (F-034, final prototype): Jars after Budget in the menu; on top what is set aside and what is free to
 * spend, in the report currency; the jars drawn on a shelf, each with Put in under it, and a dashed New jar; under them,
 * where the jar money lies. Personal: whose money the rest of the app shows doesn't change it. The jars, the family's
 * too (F-037), are in the person's own order: a jar is dragged to its place, held first with a finger, or moved with
 * Shift and an arrow key (I-056). What is set aside and free stays your own money.
 */
export function JarsPage() {
  const { t } = useTranslation();
  const jars = useQuery(jarsQuery);
  const accounts = useQuery(accountsQuery);
  const total = useQuery(accountsTotalQueryOf());
  const dialogs = useJarDialogs();
  // The jar just moved and its new place, for a screen reader
  const [said, setSaid] = useState('');
  const reorder = useReorderJars(() => {
    setSaid('');
    notifications.show({ color: 'red', message: t('jars.order.failed') });
  });
  const { listRef, itemProps, handleProps } = useShelfDrag(
    jars.data?.map((jar) => jar.id) ?? [],
    (ids, id) => {
      setSaid(
        t('jars.order.moved', {
          name: jars.data?.find((jar) => jar.id === id)?.name,
          place: ids.indexOf(id) + 1,
          count: ids.length,
        }),
      );
      void reorder(ids);
    },
  );
  const currency = total.data?.currency ?? 'UAH';
  const inJars = total.data?.inJars ?? null;
  const free = total.data?.total != null && inJars != null ? total.data.total - inJars : null;

  return (
    <div className={classes.page}>
      <header className={classes.pageHead}>
        <Title order={1}>{t('jars.title')}</Title>
        <Button leftSection={<IconPlus size={20} stroke={1.7} />} onClick={dialogs.addJar}>
          {t('jars.newJar')}
        </Button>
      </header>

      <div className={classes.summary} role="group" aria-label={t('jars.summary.label')}>
        <div>
          <span className={classes.summarySmall}>{t('jars.summary.setAside', { currency })}</span>
          {inJars == null ? (
            <Skeleton height={32} width={160} radius="sm" mt={4} />
          ) : (
            <span className={cx(classes.summaryAmount, classes.num)} data-testid="jars-set-aside">
              {formatMoney(inJars, currency)}
            </span>
          )}
        </div>
        <div>
          <span className={classes.summarySmall}>{t('jars.summary.free')}</span>
          {free == null ? (
            <Skeleton height={32} width={160} radius="sm" mt={4} />
          ) : (
            <span className={cx(classes.summaryAmount, classes.num)} data-testid="jars-free">
              {formatMoney(free, currency)}
            </span>
          )}
        </div>
      </div>

      {jars.isPending ? (
        <div
          className={classes.shelf}
          role="status"
          aria-busy="true"
          aria-label={t('jars.loading')}
        >
          <ul className={classes.shelfList}>
            {[0, 1, 2].map((i) => (
              <li key={i} className={classes.shelfItem}>
                <Skeleton height={200} radius="md" />
              </li>
            ))}
          </ul>
        </div>
      ) : jars.isError ? (
        <div className={tx.errorBanner} role="alert">
          <IconAlertCircle size={20} stroke={1.7} aria-hidden />
          <div>
            <p>{t('jars.error')}</p>
            <UnstyledButton
              className={tx.textLink}
              onClick={() => {
                void jars.refetch();
              }}
            >
              <IconRefresh size={20} stroke={1.7} aria-hidden />
              {t('jars.retry')}
            </UnstyledButton>
          </div>
        </div>
      ) : (
        <>
          <div className={classes.shelf}>
            <ul
              ref={listRef}
              className={classes.shelfList}
              data-empty={jars.data.length === 0 || undefined}
            >
              {jars.data.map((jar) => (
                <li key={jar.id} className={classes.shelfItem} {...itemProps(jar.id)}>
                  <JarTile
                    jar={jar}
                    fresh={dialogs.fresh === jar.id}
                    onOpen={dialogs.openJar}
                    handle={handleProps(jar.id)}
                  />
                  {/* F-039: the Taxes jar is filled only by the app */}
                  {jar.isTaxReserve ? (
                    <span className={taxes.mark}>{t('taxes.jar.byApp')}</span>
                  ) : (
                    <Button
                      variant="quiet"
                      leftSection={<IconPlus size={16} stroke={1.7} />}
                      aria-label={t('jars.putInto', { name: jar.name })}
                      onClick={() => {
                        dialogs.moveJar(jar, 'in');
                      }}
                    >
                      {t('jars.window.putIn')}
                    </Button>
                  )}
                </li>
              ))}
              <li className={classes.shelfItem} style={{ order: jars.data.length }}>
                <UnstyledButton
                  className={cx(classes.tile, classes.tileNew)}
                  onClick={dialogs.addJar}
                >
                  <IconPlus size={24} stroke={1.7} aria-hidden />
                  <span>{t('jars.newJar')}</span>
                </UnstyledButton>
              </li>
            </ul>
            <VisuallyHidden role="status">{said}</VisuallyHidden>
            {jars.data.length === 0 && <p className={classes.emptyText}>{t('jars.empty')}</p>}
          </div>
          <JarMoney jars={jars.data} accounts={accounts.data?.accounts ?? []} />
        </>
      )}
      {dialogs.dialogs}
    </div>
  );
}

/**
 * One jar on the shelf: the glass filled to the progress (a quarter without a goal), its name and amounts. A family jar
 * (F-037) is filled in layers, your part at the bottom, its icon light where your part covers it (B-055), and says under its goal who else saves in it. `handle`: what drags
 * it (I-056).
 */
function JarTile({
  jar,
  fresh,
  onOpen,
  handle,
}: {
  jar: Jar;
  fresh: boolean;
  onOpen: (jar: Jar) => void;
  handle: ReturnType<ReturnType<typeof useShelfDrag>['handleProps']>;
}) {
  const { t } = useTranslation();
  const goalText = useGoalText();
  // F-039: the Taxes jar has the receipt's icon and says what it is under its amount
  const Glyph = jar.isTaxReserve ? IconReceiptTax : JAR_ICONS[jar.icon];
  const { you, fill } = layersOf(jar);
  const done = reached(jar, jar.saved);
  return (
    <UnstyledButton
      className={classes.tile}
      data-testid="jar-tile"
      {...handle}
      onClick={() => {
        onOpen(jar);
      }}
    >
      <span
        className={classes.glass}
        data-fresh={fresh ? true : undefined}
        data-empty={fill === 0 ? true : undefined}
        data-family={jar.family ? true : undefined}
        style={
          {
            ...jarStyle(jar.color),
            '--fill': `${String(fill * 100)}%`,
            '--you': `${String(you * 100)}%`,
          } as CSSProperties
        }
        aria-hidden
      >
        <span className={classes.lid} />
        <span className={classes.body}>
          <span className={classes.glassIcon}>
            <Glyph size={32} stroke={1.5} />
          </span>
          {jar.family && (
            <span className={classes.glassIconYou}>
              <Glyph size={32} stroke={1.5} />
            </span>
          )}
        </span>
      </span>
      <span className={classes.tileName}>
        {jar.name}
        {jar.family && <VisuallyHidden>{t('jars.family.label')}</VisuallyHidden>}
      </span>
      <span className={cx(classes.tileAmount, classes.num)}>
        {formatMoney(jar.saved, jar.currency)}
      </span>
      {/* The goal, and for a family jar who else saves in it: one row of the shelf's grid */}
      <span className={classes.goalCell}>
        <span className={cx(classes.tileGoal, done && classes.reached)}>
          {done && <IconCheck size={16} stroke={1.7} aria-hidden />}
          {jar.isTaxReserve ? t('taxes.jar.label') : goalText(jar)}
        </span>
        {jar.family && <FamilyWith jar={jar} />}
      </span>
    </UnstyledButton>
  );
}
