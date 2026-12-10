import { Button, Skeleton, Title, UnstyledButton, VisuallyHidden } from '@mantine/core';
import { IconCheck, IconEye, IconPlus } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { accountsQuery, accountsTotalQueryOf } from '../../features/accounts/accountsApi';
import { FAMILY, ME, useWhose } from '../../features/family/whose';
import w from '../../features/family/Whose.module.css';
import { Initial } from '../../features/family/WhoseLens';
import { JarMoney } from '../../features/jars/JarMoney';
import { CloseJarDialog, JarDialog, MoveDialog } from '../../features/jars/JarParts';
import { glassFill, JAR_ICONS, jarStyle, reached } from '../../features/jars/jars';
import { jarsQuery, type Jar } from '../../features/jars/jarsApi';
import classes from '../../features/jars/Jars.module.css';
import { useGoalText } from '../../features/jars/jarTexts';
import { formatMoney } from '../../shared/format/money';
import { cx } from '../../shared/ui/cx';
import { ANDRIY, FAMILY_JARS, partsOf, type FamilyJarInfo } from './familyJarsData';
import { FamilyJarForm } from './FamilyJarForm';
import f from './FamilyJars.module.css';
import { FamilyJarWindow } from './FamilyJarWindow';
import { useVariant } from './variant';

const pct = (value: number) => `${(value * 100).toFixed(2)}%`;

/** The dialogs of the page: a family jar's window, F-034's window for your own, Put in / Take out, the form, Close. */
function useDialogs() {
  const [openId, setOpenId] = useState<string>();
  const [moving, setMoving] = useState<{ jar: Jar; kind: 'in' | 'out'; key: number }>();
  const [form, setForm] = useState<{ jar?: Jar; key: number } | null>(null);
  const [closing, setClosing] = useState<Jar>();
  const move = (jar: Jar, kind: 'in' | 'out') => {
    setMoving({ jar, kind, key: Date.now() });
  };
  const edit = (jar: Jar) => {
    setForm({ jar, key: Date.now() });
  };
  const familyInfo = openId === undefined ? undefined : FAMILY_JARS[openId];
  const dialogs = (
    <>
      {familyInfo ? (
        <FamilyJarWindow
          jarId={openId}
          info={familyInfo}
          onClose={() => {
            setOpenId(undefined);
          }}
          onMove={move}
          onEdit={edit}
        />
      ) : (
        <JarDialog
          jarId={openId}
          onClose={() => {
            setOpenId(undefined);
          }}
          onMove={move}
          onEdit={edit}
          onCloseJar={setClosing}
        />
      )}
      {moving && (
        <MoveDialog
          key={moving.key}
          target={moving}
          onClose={() => {
            setMoving(undefined);
          }}
        />
      )}
      {form && (
        <FamilyJarForm
          key={form.key}
          jar={form.jar}
          info={form.jar ? FAMILY_JARS[form.jar.id] : undefined}
          onCloseJar={setClosing}
          onClose={() => {
            setForm(null);
          }}
        />
      )}
      {closing && (
        <CloseJarDialog
          key={closing.id}
          jar={closing}
          onClose={() => {
            setClosing(undefined);
          }}
          onClosed={() => {
            setForm(null);
            setOpenId(undefined);
          }}
        />
      )}
    </>
  );
  return {
    dialogs,
    open: (jar: Jar) => {
      setOpenId(jar.id);
    },
    move,
    add: () => {
      setForm({ key: Date.now() });
    },
  };
}

/**
 * F-037 prototype: the Jars page (F-034) with the family's jars, in three directions (the story's variant). 1: one
 * shelf, a family jar's glass filled in layers by who put the money in. 2: the family's shelf, then "Only yours". 3: the
 * page follows the Whose money lens: Me shows your part of each family jar, Family the family's jars whole.
 */
export function FamilyJarsPage() {
  const { t } = useTranslation();
  const variant = useVariant();
  const { who, people, setWho } = useWhose();
  const jars = useQuery(jarsQuery);
  const accounts = useQuery(accountsQuery);
  const total = useQuery(accountsTotalQueryOf());
  const dialogs = useDialogs();
  const currency = total.data?.currency ?? 'UAH';
  const inJars = total.data?.inJars ?? null;
  const free = total.data?.total != null && inJars != null ? total.data.total - inJars : null;
  const all = jars.data ?? [];
  const family = all.filter((jar) => FAMILY_JARS[jar.id]);
  const own = all.filter((jar) => !FAMILY_JARS[jar.id]);
  const lensFamily = variant === 3 && who === FAMILY;
  const together = family.reduce((sum, jar) => sum + jar.saved, 0);

  const tiles = (list: Jar[], withNew: boolean) => (
    <div className={classes.shelf}>
      <ul className={classes.shelfList}>
        {list.map((jar) => (
          <li key={jar.id} className={classes.shelfItem}>
            <JarTile
              jar={jar}
              info={FAMILY_JARS[jar.id]}
              lensFamily={lensFamily}
              onOpen={dialogs.open}
            />
            <Button
              variant="quiet"
              leftSection={<IconPlus size={16} stroke={1.7} />}
              aria-label={t('jars.putInto', { name: jar.name })}
              onClick={() => {
                dialogs.move(jar, 'in');
              }}
            >
              {t('jars.window.putIn')}
            </Button>
          </li>
        ))}
        {withNew && (
          <li className={classes.shelfItem}>
            <UnstyledButton className={cx(classes.tile, classes.tileNew)} onClick={dialogs.add}>
              <IconPlus size={24} stroke={1.7} aria-hidden />
              <span>{t('jars.newJar')}</span>
            </UnstyledButton>
          </li>
        )}
      </ul>
    </div>
  );

  const summary = (items: { label: string; amount: number | null; id?: string }[]) => (
    <div className={classes.summary} role="group" aria-label={t('jars.summary.label')}>
      {items.map((item) => (
        <div key={item.label}>
          <span className={classes.summarySmall}>{item.label}</span>
          {item.amount == null ? (
            <Skeleton height={32} width={160} radius="sm" mt={4} />
          ) : (
            <span className={cx(classes.summaryAmount, classes.num)}>
              {formatMoney(item.amount, currency)}
            </span>
          )}
        </div>
      ))}
    </div>
  );

  let body: ReactNode;
  if (jars.isPending) {
    body = <Skeleton height={200} radius="md" />;
  } else if (variant === 2) {
    body = (
      <>
        <div className={f.shelfHead}>
          <h2>The family’s</h2>
          <Initial who={FAMILY} people={people} size="sm" />
          <p>You and {ANDRIY} save in these, each from your own accounts</p>
        </div>
        {tiles(family, false)}
        <hr className={f.rule} />
        <div className={f.shelfHead}>
          <h2>Only yours</h2>
        </div>
        {tiles(own, true)}
      </>
    );
  } else if (lensFamily) {
    body = tiles(family, true);
  } else {
    body = tiles([...family, ...own], true);
  }

  return (
    <div className={classes.page}>
      {lensFamily && (
        <p className={w.whoseLine}>
          <IconEye size={16} stroke={1.7} aria-hidden className={w.whoseIcon} />
          <span className={w.whoseText}>
            <strong>The family’s jars.</strong> Anyone in the family can put money in; each takes
            out only their own.
          </span>
          <UnstyledButton
            className={w.backToMine}
            onClick={() => {
              setWho(ME);
            }}
          >
            {t('whose.backToMine')}
          </UnstyledButton>
        </p>
      )}
      <header className={classes.pageHead}>
        <Title order={1}>{t('jars.title')}</Title>
        <Button leftSection={<IconPlus size={20} stroke={1.7} />} onClick={dialogs.add}>
          {t('jars.newJar')}
        </Button>
      </header>
      {lensFamily
        ? summary([
            { label: 'Saved together, in UAH', amount: jars.isPending ? null : together },
            {
              label: 'Your part',
              amount: jars.isPending
                ? null
                : family.reduce((sum, jar) => {
                    const info = FAMILY_JARS[jar.id];
                    return sum + (info ? partsOf(info).you : 0);
                  }, 0),
            },
          ])
        : summary([
            { label: t('jars.summary.setAside', { currency }), amount: inJars },
            { label: t('jars.summary.free'), amount: free },
            ...(variant === 2
              ? [
                  {
                    label: 'In the family’s jars, together',
                    amount: jars.isPending ? null : together,
                  },
                ]
              : []),
          ])}
      {body}
      {!lensFamily && (
        <JarMoney jars={own.concat(family)} accounts={accounts.data?.accounts ?? []} />
      )}
      {dialogs.dialogs}
    </div>
  );
}

/**
 * One jar on the shelf. A family jar: variant 1 fills the glass in layers (yours, then Andriy's) and says "With
 * Andriy"; variant 2 lists each one's part under it; variant 3 fills only your part, the others' a dashed line, with
 * "yours of …" (in the lens's Family the whole jar and each one's part).
 */
function JarTile({
  jar,
  info,
  lensFamily,
  onOpen,
}: {
  jar: Jar;
  info: FamilyJarInfo | undefined;
  lensFamily: boolean;
  onOpen: (jar: Jar) => void;
}) {
  const variant = useVariant();
  const goalText = useGoalText();
  const { people } = useWhose();
  const Glyph = JAR_ICONS[jar.icon];
  const fill = glassFill(jar);
  const done = reached(jar, jar.saved);
  const parts = info ? partsOf(info) : null;
  const money = (amount: number) => formatMoney(amount, jar.currency);
  const yourShare = parts ? parts.you / jar.saved : 1;
  // Variant 3, Me: the glass to your part, the dashed line where everyone's reaches
  const mine = variant === 3 && !lensFamily;
  const youFill =
    parts && mine ? glassFill({ goal: jar.goal, saved: parts.you }) : fill * yourShare;
  const otherFill = fill - youFill;
  const layered = parts !== null && variant !== 2;

  let amount = money(jar.saved);
  let goalCell: ReactNode = (
    <span className={cx(classes.tileGoal, done && classes.reached)}>
      {done && <IconCheck size={16} stroke={1.7} aria-hidden />}
      {goalText(jar)}
    </span>
  );
  if (parts) {
    if (variant === 1) {
      goalCell = (
        <span className={f.goalCell}>
          <span>{goalText(jar)}</span>
          <span className={f.with}>
            <Initial who={FAMILY} people={people} size="sm" />
            With {ANDRIY}
          </span>
        </span>
      );
    } else if (variant === 2 || lensFamily) {
      goalCell = (
        <span className={f.goalCell}>
          <span>{goalText(jar)}</span>
          <dl className={f.parts}>
            <dt>You</dt>
            <dd className={classes.num}>{money(parts.you)}</dd>
            <dt>{ANDRIY}</dt>
            <dd className={classes.num}>{money(parts.andriy)}</dd>
          </dl>
        </span>
      );
    } else {
      amount = money(parts.you);
      goalCell = (
        <span className={f.goalCell}>
          <span>
            Yours of <span className={classes.num}>{money(jar.saved)}</span> together
          </span>
          <span className={f.with}>
            <Initial who={FAMILY} people={people} size="sm" />
            With {ANDRIY}
          </span>
        </span>
      );
    }
  }

  return (
    <UnstyledButton
      className={classes.tile}
      data-testid="jar-tile"
      onClick={() => {
        onOpen(jar);
      }}
    >
      <span className={classes.glass} style={jarStyle(jar.color)} aria-hidden>
        <span className={classes.lid} />
        {layered ? (
          <span
            className={f.body}
            style={
              { '--you': pct(youFill), '--other': pct(Math.max(0, otherFill)) } as CSSProperties
            }
          >
            <span className={cx(f.layer, f.layerYou)} />
            <span className={cx(f.layer, mine ? f.layerGhost : f.layerOther)} />
            <span className={f.glassIcon}>
              <Glyph size={32} stroke={1.5} />
            </span>
          </span>
        ) : (
          // F-034's glass as it is
          <span
            className={classes.body}
            data-empty={fill === 0 ? true : undefined}
            style={{ '--fill': pct(fill) } as CSSProperties}
          >
            <span className={classes.glassIcon}>
              <Glyph size={32} stroke={1.5} />
            </span>
          </span>
        )}
      </span>
      <span className={classes.tileName}>
        {jar.name}
        {parts && <VisuallyHidden>, the family’s jar</VisuallyHidden>}
      </span>
      <span className={cx(classes.tileAmount, classes.num)}>{amount}</span>
      {goalCell}
    </UnstyledButton>
  );
}
