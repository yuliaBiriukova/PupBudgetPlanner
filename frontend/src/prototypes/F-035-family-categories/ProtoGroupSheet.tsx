import { Button, TextInput, UnstyledButton } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconEyeOff, IconTrash, IconUser, IconUsers } from '@tabler/icons-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CategoryKind } from '../../features/categories/categoriesApi';
import classes from '../../features/categories/CategorySheets.module.css';
import { PlaceList } from '../../features/categories/PlaceList';
import pills from '../../shared/ui/Pills.module.css';
import { ResponsiveDialog } from '../../shared/ui/ResponsiveDialog';
import { useDesktopAutofocus } from '../../shared/ui/useDesktopAutofocus';
import { PARTNER, type ProtoGroup, type Share } from './data';
import f from './FamilyCategories.module.css';
import { groupsOf, sameName, shownOf } from './rules';
import { useStore } from './storeContext';

/** A group to change, or a new one of a kind (Variant 3: of the set the page shows). */
export type GroupTarget = { groupId: string } | { newKind: CategoryKind; share?: Share };

const KINDS: readonly CategoryKind[] = ['Income', 'Expense'];
const ICON = { size: 20, stroke: 1.7 } as const;

type Asking = 'share' | 'me' | 'remove';

function groupShareText(share: Share, group?: ProtoGroup) {
  if (share === 'Family') {
    const own = group?.categories.filter((c) => c.isPrivate && !c.hidden) ?? [];
    return `${PARTNER} gets it too${group ? ', with its categories' : ''}. A change to it is for both of you.${
      own.length
        ? ` ${own.map((c) => `“${c.name}”`).join(', ')} is private and stays only yours.`
        : ''
    }`;
  }
  return group?.share === 'Family'
    ? `It and its categories are only yours from now on. ${PARTNER}’s copies stay, as ${PARTNER}’s own.`
    : `Only you have it. ${PARTNER} doesn’t get it.`;
}

/** Why a group can't go yet, or what removing it does (F-029's rules). */
function removal(group: ProtoGroup, groups: ProtoGroup[]) {
  if (groupsOf(groups, group.kind).length <= 1) return { cannot: 'last' as const };
  const shown = shownOf(group).length;
  if (shown > 0) return { cannot: 'inUse' as const, shown };
  return { can: group.categories.length === 0 ? ('delete' as const) : ('hide' as const) };
}

/**
 * A group's sheet (F-029) with F-035's Family and Mine, as the category's sheet has them in each variant. A Family
 * group has Hide for me (with its categories, for you only) besides removing it for everyone once it's empty.
 */
export function ProtoGroupSheet({ target, onClose }: { target: GroupTarget; onClose: () => void }) {
  const { t } = useTranslation();
  const store = useStore();
  const { groups, variant, inFamily } = store;
  const [group] = useState(() =>
    'groupId' in target ? groups.find((g) => g.id === target.groupId) : undefined,
  );
  const [kind, setKind] = useState<CategoryKind>(
    group?.kind ?? ('newKind' in target ? target.newKind : 'Expense'),
  );
  const [share, setShare] = useState<Share>(
    group?.share ?? ('share' in target && target.share ? target.share : 'Family'),
  );
  const others = groupsOf(groups, kind).filter((g) => g.id !== group?.id);
  const [name, setName] = useState(group?.name ?? '');
  const [place, setPlace] = useState(() => {
    const at = group ? groupsOf(groups, group.kind).findIndex((g) => g.id === group.id) : -1;
    return at >= 0 ? at : others.length;
  });
  const [tried, setTried] = useState(false);
  const [asking, setAsking] = useState<Asking>();
  const autofocus = useDesktopAutofocus();

  const familyOne = inFamily && group?.share === 'Family';
  const can = group ? removal(group, groups) : undefined;

  if (group && asking) {
    const back = () => {
      setAsking(undefined);
    };
    if (asking === 'share') {
      const to: Share = group.share === 'Family' ? 'Mine' : 'Family';
      return (
        <ResponsiveDialog
          opened
          onClose={onClose}
          title={
            to === 'Family'
              ? `Share “${group.name}” with the family?`
              : `Make “${group.name}” only yours?`
          }
          footer={
            <>
              <Button variant="quiet" onClick={back}>
                {t('categories.sheet.keep')}
              </Button>
              <Button
                leftSection={to === 'Family' ? <IconUsers {...ICON} /> : <IconUser {...ICON} />}
                onClick={() => {
                  store.setGroupShare(group.id, to);
                  notifications.show({
                    message:
                      to === 'Family'
                        ? `“${group.name}” is the family’s now`
                        : `“${group.name}” is only yours now`,
                  });
                  onClose();
                }}
              >
                {to === 'Family' ? 'Share' : 'Make it mine'}
              </Button>
            </>
          }
        >
          <p className={classes.dialogText}>{groupShareText(to, group)}</p>
        </ResponsiveDialog>
      );
    }
    const forMe = asking === 'me';
    const deletes = !forMe && can && 'can' in can && can.can === 'delete';
    return (
      <ResponsiveDialog
        opened
        onClose={onClose}
        title={
          forMe
            ? `Hide “${group.name}” for you?`
            : t(deletes ? 'categories.sheet.askDeleteGroup' : 'categories.sheet.askHideGroup', {
                name: group.name,
              })
        }
        footer={
          <>
            <Button variant="quiet" onClick={back}>
              {t('categories.sheet.keep')}
            </Button>
            <Button
              variant={deletes ? 'danger' : undefined}
              leftSection={deletes ? <IconTrash {...ICON} /> : <IconEyeOff {...ICON} />}
              onClick={() => {
                const done = store.removeGroup(group.id, forMe ? 'me' : 'everyone');
                notifications.show({
                  message: forMe
                    ? `“${group.name}” is hidden for you`
                    : t(
                        done === 'Deleted'
                          ? 'categories.done.groupDeleted'
                          : 'categories.done.groupHidden',
                        { name: group.name },
                      ),
                });
                onClose();
              }}
            >
              {forMe
                ? 'Hide for me'
                : t(deletes ? 'categories.sheet.delete' : 'categories.sheet.hide')}
            </Button>
          </>
        }
      >
        <p className={classes.dialogText}>
          {forMe
            ? `It leaves your lists with its ${String(shownOf(group).length)} categories. ${PARTNER} keeps it all, and your transactions keep their categories.`
            : familyOne
              ? `It goes for you and ${PARTNER}.`
              : t(deletes ? 'categories.sheet.groupDelete' : 'categories.sheet.groupHide')}
        </p>
      </ResponsiveDialog>
    );
  }

  const twin = groups.find((g) => g.id !== group?.id && sameName(g.name, name));
  const nameError = !name.trim()
    ? tried
      ? t('categories.names.empty')
      : undefined
    : twin
      ? t('categories.names.groupTaken', { name: twin.name })
      : undefined;

  const submit = () => {
    setTried(true);
    if (!name.trim() || twin) return;
    const clean = name.trim();
    store.saveGroup({ id: group?.id, kind, name: clean, place, share });
    notifications.show({
      message: t(group ? 'categories.done.groupSaved' : 'categories.done.groupAdded', {
        name: clean,
      }),
    });
    onClose();
  };

  const shareChoice = inFamily && variant === 'marked' && (
    <div className={classes.field}>
      <span className={classes.fieldLabel} id="group-share-label">
        Who has it
      </span>
      <div className={pills.pills} role="radiogroup" aria-labelledby="group-share-label">
        {(['Family', 'Mine'] as const).map((s) => (
          <UnstyledButton
            key={s}
            className={pills.pill}
            role="radio"
            aria-checked={share === s}
            onClick={() => {
              setShare(s);
            }}
          >
            {s === 'Family' ? `You and ${PARTNER}` : 'Only me'}
          </UnstyledButton>
        ))}
      </div>
      {share !== group?.share && <p className={f.shareHelp}>{groupShareText(share, group)}</p>}
    </div>
  );

  const newFor = inFamily && variant !== 'marked' && !group && (
    <div className={classes.facts}>
      {share === 'Family' ? (
        <IconUsers {...ICON} aria-hidden />
      ) : (
        <IconUser {...ICON} aria-hidden />
      )}
      <p>{groupShareText(share)}</p>
    </div>
  );

  const shareRow = inFamily && variant !== 'marked' && group && (
    <div className={classes.removeRow}>
      <div>
        <p className={classes.removeTitle}>
          {group.share === 'Family' ? `You and ${PARTNER} have it` : 'Only you have it'}
        </p>
        <p className={classes.removeText}>
          {group.share === 'Family'
            ? 'A change to it is for both of you.'
            : `${PARTNER} doesn’t have it.`}
        </p>
      </div>
      <Button
        variant="quiet"
        leftSection={group.share === 'Family' ? <IconUser {...ICON} /> : <IconUsers {...ICON} />}
        onClick={() => {
          setAsking('share');
        }}
      >
        {group.share === 'Family' ? 'Make it mine' : 'Share with family'}
      </Button>
    </div>
  );

  const removeText =
    !can || 'can' in can
      ? t(can?.can === 'delete' ? 'categories.sheet.groupDelete' : 'categories.sheet.groupHide')
      : can.cannot === 'last'
        ? t(`categories.sheet.groupLast.${group?.kind ?? 'Expense'}`)
        : t('categories.sheet.groupInUse', { count: can.shown });

  return (
    <ResponsiveDialog
      opened
      onClose={onClose}
      title={t(group ? 'categories.sheet.editGroup' : 'categories.sheet.newGroup')}
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            {t('categories.sheet.cancel')}
          </Button>
          <Button onClick={submit}>
            {t(group ? 'categories.sheet.save' : 'categories.sheet.add')}
          </Button>
        </>
      }
    >
      <TextInput
        label={t('categories.sheet.name')}
        value={name}
        maxLength={50}
        data-autofocus={autofocus}
        onChange={(event) => {
          setName(event.currentTarget.value);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') submit();
        }}
        error={nameError}
      />
      {newFor}
      {!group && (
        <div className={classes.field}>
          <span className={classes.fieldLabel} id="group-kind-label">
            {t('categories.sheet.kind')}
          </span>
          <div className={pills.pills} role="radiogroup" aria-labelledby="group-kind-label">
            {KINDS.map((k) => (
              <UnstyledButton
                key={k}
                className={pills.pill}
                role="radio"
                aria-checked={k === kind}
                onClick={() => {
                  setKind(k);
                  setPlace(groupsOf(groups, k).length);
                }}
              >
                {t(`categories.kind.${k}`)}
              </UnstyledButton>
            ))}
          </div>
        </div>
      )}
      {shareChoice}
      <PlaceList
        label={t(`categories.sheet.placeAmong.${kind}`)}
        names={others}
        current={name.trim() || t('categories.sheet.newGroup')}
        place={place}
        setPlace={setPlace}
      />
      {shareRow}
      {group && familyOne && can && !('cannot' in can && can.cannot === 'last') && (
        <div className={classes.removeRow}>
          <div>
            <p className={classes.removeTitle}>Hide for me</p>
            <p className={classes.removeText}>With its categories. {PARTNER} keeps it all.</p>
          </div>
          <Button
            variant="quiet"
            leftSection={<IconEyeOff {...ICON} />}
            onClick={() => {
              setAsking('me');
            }}
          >
            Hide for me
          </Button>
        </div>
      )}
      {group && (
        <div className={classes.removeRow}>
          <div>
            <p className={classes.removeTitle}>
              {familyOne ? 'Remove for everyone' : t('categories.sheet.removeGroup')}
            </p>
            <p className={classes.removeText}>{removeText}</p>
          </div>
          {can && 'can' in can && (
            <Button
              variant={can.can === 'delete' ? 'danger-quiet' : 'quiet'}
              leftSection={
                can.can === 'delete' ? <IconTrash {...ICON} /> : <IconEyeOff {...ICON} />
              }
              onClick={() => {
                setAsking('remove');
              }}
            >
              {t(can.can === 'delete' ? 'categories.sheet.delete' : 'categories.sheet.hide')}
            </Button>
          )}
        </div>
      )}
    </ResponsiveDialog>
  );
}
