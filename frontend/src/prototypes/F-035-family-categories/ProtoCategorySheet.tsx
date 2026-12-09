import { Button, TextInput, UnstyledButton } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconEye,
  IconEyeOff,
  IconInfoCircle,
  IconTrash,
  IconUser,
  IconUsers,
} from '@tabler/icons-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import classes from '../../features/categories/CategorySheets.module.css';
import { PlaceList } from '../../features/categories/PlaceList';
import pills from '../../shared/ui/Pills.module.css';
import { ResponsiveDialog } from '../../shared/ui/ResponsiveDialog';
import { useDesktopAutofocus } from '../../shared/ui/useDesktopAutofocus';
import { PARTNER, type Hidden, type ProtoCategory, type ProtoGroup, type Share } from './data';
import f from './FamilyCategories.module.css';
import { findCategory, groupsOf, sameName, shareText, shownOf } from './rules';
import { useStore } from './storeContext';

/** A category to change, or a new one in a group (Variants 2 and 3: for the family or only you, by where + was). */
export type CategoryTarget = { categoryId: string } | { newIn: string; share?: Share };

type Asking = 'share' | 'me' | 'everyone' | 'remove';

const ICON = { size: 20, stroke: 1.7 } as const;

const PRIVATE_TEXT = (name: string) =>
  `“${name}” is private. Shared with the family it stops being private: ${PARTNER} sees what’s spent in it.`;

/**
 * A category's sheet (F-029) with F-035's Family and Mine. Variant 1: a "Who has it" choice in the form. Variants 2
 * and 3: the new one is for the family or only you by where + was tapped; Share with family or Make it mine is a row
 * of its own, asked again. In a family a Family one has Hide for me and Hide (or Delete) for everyone.
 */
export function ProtoCategorySheet({
  target,
  onClose,
}: {
  target: CategoryTarget;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const store = useStore();
  const { groups, variant, inFamily } = store;
  const [found] = useState(() =>
    'categoryId' in target ? findCategory(groups, target.categoryId) : undefined,
  );
  const startGroup = found?.group ?? groups.find((g) => 'newIn' in target && g.id === target.newIn);
  const category = found?.category;
  const selfId = category?.id;
  const othersIn = (g: ProtoGroup | undefined) =>
    g ? shownOf(g).filter((c) => c.id !== selfId) : [];

  const [name, setName] = useState(category?.name ?? '');
  const [groupId, setGroupId] = useState(startGroup?.id ?? '');
  const [share, setShare] = useState<Share>(
    category?.share ??
      ('share' in target && target.share ? target.share : (startGroup?.share ?? 'Family')),
  );
  const [place, setPlace] = useState(() => {
    const at = startGroup ? shownOf(startGroup).findIndex((c) => c.id === selfId) : -1;
    return at >= 0 ? at : othersIn(startGroup).length;
  });
  const [tried, setTried] = useState(false);
  const [asking, setAsking] = useState<Asking>();
  const autofocus = useDesktopAutofocus();

  const group = groups.find((g) => g.id === groupId);
  if (!group) return null;
  const familyHere = inFamily && share === 'Family';
  const used = (c: ProtoCategory, hidden: Hidden) =>
    c.count + (hidden === 'everyone' ? c.othersCount : 0) > 0;

  if (category?.hidden) {
    const forMe = category.hidden === 'me' && inFamily;
    return (
      <ResponsiveDialog
        opened
        onClose={onClose}
        title={
          forMe
            ? `“${category.name}” is hidden for you`
            : t('categories.sheet.hiddenTitle', { name: category.name })
        }
        footer={
          <>
            <Button variant="quiet" onClick={onClose}>
              {t('categories.sheet.close')}
            </Button>
            <Button
              leftSection={<IconEye {...ICON} />}
              onClick={() => {
                store.showCategory(category.id);
                notifications.show({
                  message: t('categories.done.back', { name: category.name, group: group.name }),
                });
                onClose();
              }}
            >
              {t('categories.sheet.showAgain')}
            </Button>
          </>
        }
      >
        <p className={classes.dialogText}>
          {forMe
            ? `${PARTNER} still has it. Shown again, it’s back at the end of ${group.name} for you too.`
            : category.share === 'Family' && inFamily
              ? `Hidden for you and ${PARTNER}. Its transactions keep it. Shown again, it’s back in ${group.name} for both of you.`
              : t('categories.sheet.hiddenText', { count: category.count, group: group.name })}
        </p>
      </ResponsiveDialog>
    );
  }

  if (category && asking) {
    const back = () => {
      setAsking(undefined);
    };
    if (asking === 'share') {
      const to: Share = category.share === 'Family' ? 'Mine' : 'Family';
      return (
        <ResponsiveDialog
          opened
          onClose={onClose}
          title={
            to === 'Family'
              ? `Share “${category.name}” with the family?`
              : `Make “${category.name}” only yours?`
          }
          footer={
            <>
              <Button variant="quiet" onClick={back}>
                {t('categories.sheet.keep')}
              </Button>
              <Button
                leftSection={to === 'Family' ? <IconUsers {...ICON} /> : <IconUser {...ICON} />}
                onClick={() => {
                  store.setCategoryShare(category.id, to);
                  notifications.show({
                    message:
                      to === 'Family'
                        ? `“${category.name}” is the family’s now`
                        : `“${category.name}” is only yours now`,
                  });
                  onClose();
                }}
              >
                {to === 'Family' ? 'Share' : 'Make it mine'}
              </Button>
            </>
          }
        >
          <p className={classes.dialogText}>
            {shareText(to, { was: category.share, twin: category.partnerHasTwin, group })}
          </p>
          {to === 'Family' && category.isPrivate && (
            <p className={f.warn}>{PRIVATE_TEXT(category.name)}</p>
          )}
        </ResponsiveDialog>
      );
    }
    const hidden: Hidden = asking === 'me' ? 'me' : 'everyone';
    const familyOne = inFamily && category.share === 'Family';
    const hide = asking === 'me' || used(category, hidden);
    const both = familyOne && asking === 'everyone' ? ` for you and ${PARTNER}` : '';
    return (
      <ResponsiveDialog
        opened
        onClose={onClose}
        title={
          asking === 'me'
            ? `Hide “${category.name}” for you?`
            : `${hide ? 'Hide' : 'Delete'} “${category.name}”${both}?`
        }
        footer={
          <>
            <Button variant="quiet" onClick={back}>
              {t('categories.sheet.keep')}
            </Button>
            <Button
              variant={hide ? undefined : 'danger'}
              leftSection={hide ? <IconEyeOff {...ICON} /> : <IconTrash {...ICON} />}
              onClick={() => {
                const removal = store.removeCategory(category.id, familyOne ? hidden : 'everyone');
                notifications.show({
                  message:
                    asking === 'me'
                      ? `“${category.name}” is hidden for you`
                      : t(
                          removal === 'Deleted'
                            ? 'categories.done.deleted'
                            : 'categories.done.hidden',
                          { name: category.name },
                        ),
                });
                onClose();
              }}
            >
              {asking === 'me'
                ? 'Hide for me'
                : t(hide ? 'categories.sheet.hide' : 'categories.sheet.delete')}
            </Button>
          </>
        }
      >
        <p className={classes.dialogText}>
          {asking === 'me'
            ? `It leaves your lists and the quick-add form. ${PARTNER} keeps it, and a change ${PARTNER} makes to it reaches your copy too.`
            : hide
              ? familyOne
                ? `You and ${PARTNER} have ${String(category.count + category.othersCount)} transactions in it, so it’s hidden for both of you rather than deleted.`
                : t('categories.sheet.hideWhy', { count: category.count })
              : familyOne
                ? `Neither of you has used it: it’s deleted for both of you.`
                : t('categories.sheet.deleteText')}
        </p>
        {hide && (
          <div className={classes.facts}>
            <IconInfoCircle {...ICON} aria-hidden />
            <p>{t('categories.sheet.hideFacts')}</p>
          </div>
        )}
      </ResponsiveDialog>
    );
  }

  const twin = group.categories.find((c) => c.id !== selfId && sameName(c.name, name));
  const nameError = !name.trim()
    ? tried
      ? t('categories.names.empty')
      : undefined
    : twin
      ? t('categories.names.taken', { name: twin.name, group: group.name })
      : undefined;

  const submit = () => {
    setTried(true);
    if (!name.trim() || twin) return;
    const clean = name.trim();
    store.saveCategory({ id: category?.id, groupId: group.id, name: clean, place, share });
    const moved = found && found.group.id !== group.id;
    notifications.show({
      message: !category
        ? share === 'Family' && inFamily
          ? `“${clean}” is added for you and ${PARTNER}`
          : t('categories.done.added', { name: clean })
        : moved
          ? t('categories.done.moved', { name: clean, group: group.name })
          : t('categories.done.saved', { name: clean }),
    });
    onClose();
  };

  // Variant 1: the choice in the form
  const shareChoice = inFamily && variant === 'marked' && (
    <div className={classes.field}>
      <span className={classes.fieldLabel} id="category-share-label">
        Who has it
      </span>
      <div className={pills.pills} role="radiogroup" aria-labelledby="category-share-label">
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
      {share !== category?.share && (
        <p className={f.shareHelp}>
          {shareText(share, { was: category?.share, twin: category?.partnerHasTwin, group })}
        </p>
      )}
      {category?.isPrivate && share === 'Family' && (
        <p className={f.warn}>{PRIVATE_TEXT(category.name)}</p>
      )}
    </div>
  );

  // Variants 2 and 3: a new one says whose it is, from where + was tapped
  const newFor = inFamily && variant !== 'marked' && !category && (
    <div className={classes.facts}>
      {share === 'Family' ? (
        <IconUsers {...ICON} aria-hidden />
      ) : (
        <IconUser {...ICON} aria-hidden />
      )}
      <p>{shareText(share, { group })}</p>
    </div>
  );

  const shareRow = inFamily && variant !== 'marked' && category && (
    <div className={classes.removeRow}>
      <div>
        <p className={classes.removeTitle}>
          {category.share === 'Family' ? `You and ${PARTNER} have it` : 'Only you have it'}
        </p>
        <p className={classes.removeText}>
          {category.share === 'Family'
            ? `A change to it is for both of you.`
            : category.isPrivate
              ? `It’s private: ${PARTNER} doesn’t see what’s spent in it.`
              : `${PARTNER} doesn’t have it.`}
        </p>
      </div>
      <Button
        variant="quiet"
        leftSection={category.share === 'Family' ? <IconUser {...ICON} /> : <IconUsers {...ICON} />}
        onClick={() => {
          setAsking('share');
        }}
      >
        {category.share === 'Family' ? 'Make it mine' : 'Share with family'}
      </Button>
    </div>
  );

  const familyOne = inFamily && category?.share === 'Family';
  const removeRows = category && (
    <>
      {familyOne && (
        <div className={classes.removeRow}>
          <div>
            <p className={classes.removeTitle}>Hide for me</p>
            <p className={classes.removeText}>{PARTNER} keeps it; your transactions keep it too.</p>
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
      <div className={classes.removeRow}>
        <div>
          <p className={classes.removeTitle}>
            {familyOne
              ? used(category, 'everyone')
                ? 'Hide for everyone'
                : 'Delete for everyone'
              : t(
                  used(category, 'everyone')
                    ? 'categories.sheet.hideCategory'
                    : 'categories.sheet.deleteCategory',
                )}
          </p>
          <p className={classes.removeText}>
            {familyOne
              ? used(category, 'everyone')
                ? `You and ${PARTNER} have ${String(category.count + category.othersCount)} transactions in it.`
                : `Neither of you has used it.`
              : used(category, 'everyone')
                ? t('categories.sheet.hideWhy', { count: category.count })
                : t('categories.sheet.deleteWhy')}
          </p>
        </div>
        <Button
          variant={used(category, 'everyone') ? 'quiet' : 'danger-quiet'}
          leftSection={
            used(category, 'everyone') ? <IconEyeOff {...ICON} /> : <IconTrash {...ICON} />
          }
          onClick={() => {
            setAsking(familyOne ? 'everyone' : 'remove');
          }}
        >
          {t(used(category, 'everyone') ? 'categories.sheet.hide' : 'categories.sheet.delete')}
        </Button>
      </div>
    </>
  );

  return (
    <ResponsiveDialog
      opened
      onClose={onClose}
      title={
        category
          ? t('categories.sheet.editCategory')
          : familyHere && variant !== 'marked'
            ? 'New family category'
            : t('categories.sheet.newCategory')
      }
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            {t('categories.sheet.cancel')}
          </Button>
          <Button onClick={submit}>
            {t(category ? 'categories.sheet.save' : 'categories.sheet.add')}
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
      {shareChoice}
      <div className={classes.field}>
        <span className={classes.fieldLabel} id="category-group-label">
          {t('categories.sheet.group')}
        </span>
        <div className={pills.pills} role="radiogroup" aria-labelledby="category-group-label">
          {groupsOf(groups, group.kind).map((g) => (
            <UnstyledButton
              key={g.id}
              className={pills.pill}
              role="radio"
              aria-checked={g.id === group.id}
              onClick={() => {
                if (g.id === group.id) return;
                setGroupId(g.id);
                setPlace(othersIn(g).length);
              }}
            >
              {g.name}
            </UnstyledButton>
          ))}
        </div>
      </div>
      <PlaceList
        label={t('categories.sheet.placeIn', { group: group.name })}
        names={othersIn(group)}
        current={name.trim() || t('categories.sheet.newCategory')}
        place={place}
        setPlace={setPlace}
      />
      {shareRow}
      {removeRows}
    </ResponsiveDialog>
  );
}
