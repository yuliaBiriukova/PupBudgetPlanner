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
import pills from '../../shared/ui/Pills.module.css';
import { ResponsiveDialog } from '../../shared/ui/ResponsiveDialog';
import { useDesktopAutofocus } from '../../shared/ui/useDesktopAutofocus';
import {
  CategoryNameError,
  useRemoveCategory,
  useRestoreCategory,
  useSaveCategory,
  useShareCategory,
  type Category,
  type CategoryGroup,
  type Share,
} from './categoriesApi';
import classes from './CategorySheets.module.css';
import {
  checkCategoryName,
  findCategory,
  groupsOf,
  shownOf,
  type NameCheck,
} from './categoryRules';
import { useFamilyHere } from './familyPeople';
import { FieldMistake } from './FieldMistake';
import { PlaceList } from './PlaceList';

/**
 * A category to change, or a new one in a group; in a family (F-035) for the family or only for you, by the run whose
 * + Add was tapped.
 */
export type CategoryTarget = { categoryId: string } | { newIn: string; share?: Share };

const MAX_NAME = 50;

/** The name's mistake under the field, with "Show it again" when a hidden category has the name. */
function NameError({
  check,
  group,
  onShowTwin,
}: {
  check: Exclude<NameCheck, { ok: true }>;
  group: CategoryGroup;
  onShowTwin: (twin: Category) => void;
}) {
  const { t } = useTranslation();
  if (check.error === 'empty') return <>{t('categories.names.empty')}</>;
  if (check.error === 'taken')
    return <>{t('categories.names.taken', { name: check.twin, group: group.name })}</>;
  return (
    <>
      {t('categories.names.takenHidden', { name: check.twin.name, group: group.name })}{' '}
      <UnstyledButton
        className={classes.twin}
        onClick={() => {
          onShowTwin(check.twin);
        }}
      >
        {t('categories.names.showItAgain')}
      </UnstyledButton>
    </>
  );
}

/** What the sheet asks again: share or make it yours, hide for me, or remove (for everyone in a family). */
type Asking = 'share' | 'forMe' | 'remove';

const ICON = { size: 20, stroke: 1.7 } as const;

/**
 * A category's own sheet (F-029, a dialog on the desktop): its name, its group (of its kind), its place in the group,
 * and Hide or Delete at the end, asked again in the same sheet. A hidden one's sheet says it keeps its transactions,
 * with Show again. A new one starts at the end of the group it was added to.
 *
 * In a family (F-035, final prototype "Two runs"): a new one says whose it is; a row says who has it, with *Make it
 * mine* or *Share with family*, asked again with what it does; a Family one has *Hide for me* and *Hide* (or *Delete*)
 * *for everyone*, counting everyone's transactions.
 */
export function CategorySheet({
  target,
  groups,
  onClose,
}: {
  target: CategoryTarget;
  groups: CategoryGroup[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const family = useFamilyHere();
  // As it was when the sheet opened: it stays so while the page fetches the change and the sheet closes
  const [found] = useState(() =>
    'categoryId' in target ? findCategory(groups, target.categoryId) : undefined,
  );
  const startGroup = found?.group ?? groups.find((g) => 'newIn' in target && g.id === target.newIn);
  const selfId = found?.category.id;
  const othersIn = (g: CategoryGroup | undefined) =>
    g ? shownOf(g).filter((c) => c.id !== selfId) : [];

  const [name, setName] = useState(found?.category.name ?? '');
  const [groupId, setGroupId] = useState(startGroup?.id ?? '');
  const [place, setPlace] = useState(() => {
    const at = startGroup ? shownOf(startGroup).findIndex((c) => c.id === selfId) : -1;
    return at >= 0 ? at : othersIn(startGroup).length;
  });
  const [tried, setTried] = useState(false);
  const [asking, setAsking] = useState<Asking>();
  const autofocus = useDesktopAutofocus();
  const save = useSaveCategory();
  const remove = useRemoveCategory();
  const restore = useRestoreCategory();
  const share = useShareCategory();

  const group = groups.find((g) => g.id === groupId);
  if (!group) return null;
  const category = found?.category;
  const busy = save.isPending || remove.isPending || restore.isPending || share.isPending;
  const failed =
    (save.isError && !(save.error instanceof CategoryNameError)) ||
    remove.isError ||
    restore.isError ||
    share.isError;
  const error = failed ? (
    <p className={classes.formError} role="alert">
      {t('categories.errors.save')}
    </p>
  ) : null;
  const back = () => {
    setAsking(undefined);
  };

  // A new one in a family: the family's when added in the family's run
  const newForFamily = Boolean(family && 'newIn' in target && target.share === 'Family');
  // A Family one in a family (F-035): its changes are everyone's
  const familyOne = Boolean(family && category?.isFamily);
  const others = family ? { others: family.others, count: family.count } : { others: '', count: 1 };
  // Everyone's transactions count when a Family one goes for everyone
  const everyone = (c: Category) =>
    c.transactionCount + (familyOne ? (c.familyTransactionCount ?? 0) : 0);

  const showAgain = (shown: Category, inGroup: CategoryGroup) => {
    restore.mutate(shown.id, {
      onSuccess: () => {
        notifications.show({
          message: t('categories.done.back', { name: shown.name, group: inGroup.name }),
        });
        onClose();
      },
    });
  };

  // A hidden category: what it keeps, and Show again
  if (category?.isHidden) {
    const forMe = Boolean(family && category.hiddenForMe);
    return (
      <ResponsiveDialog
        opened
        onClose={onClose}
        title={t(forMe ? 'categories.family.hiddenForMeTitle' : 'categories.sheet.hiddenTitle', {
          name: category.name,
        })}
        footer={
          <>
            <Button variant="quiet" onClick={onClose}>
              {t('categories.sheet.close')}
            </Button>
            <Button
              leftSection={<IconEye {...ICON} />}
              loading={restore.isPending}
              onClick={() => {
                showAgain(category, group);
              }}
            >
              {t('categories.sheet.showAgain')}
            </Button>
          </>
        }
      >
        <p className={classes.dialogText}>
          {forMe
            ? t('categories.family.hiddenForMeText', { ...others, group: group.name })
            : familyOne
              ? t('categories.family.hiddenEveryoneText', { ...others, group: group.name })
              : t('categories.sheet.hiddenText', {
                  count: category.transactionCount,
                  group: group.name,
                })}
        </p>
        {error}
      </ResponsiveDialog>
    );
  }

  // Share with family or Make it mine, asked again (F-035)
  if (category && asking === 'share') {
    const to: Share = familyOne ? 'Mine' : 'Family';
    return (
      <ResponsiveDialog
        opened
        onClose={onClose}
        title={t(to === 'Family' ? 'categories.family.askShare' : 'categories.family.askMine', {
          name: category.name,
        })}
        footer={
          <>
            <Button variant="quiet" onClick={back}>
              {t('categories.sheet.keep')}
            </Button>
            <Button
              leftSection={to === 'Family' ? <IconUsers {...ICON} /> : <IconUser {...ICON} />}
              loading={share.isPending}
              onClick={() => {
                share.mutate(
                  { id: category.id, to },
                  {
                    onSuccess: () => {
                      notifications.show({
                        message: t(
                          to === 'Family'
                            ? 'categories.family.doneShared'
                            : 'categories.family.doneMine',
                          { name: category.name },
                        ),
                      });
                      onClose();
                    },
                  },
                );
              }}
            >
              {t(to === 'Family' ? 'categories.family.shareButton' : 'categories.family.makeMine')}
            </Button>
          </>
        }
      >
        <p className={classes.dialogText}>
          {to === 'Mine'
            ? t('categories.family.mineText', others)
            : category.othersHaveTwin
              ? t('categories.family.shareTwin', others)
              : group.isFamily
                ? t('categories.family.shareText', others)
                : t('categories.family.shareWithGroup', { ...others, group: group.name })}
        </p>
        {to === 'Family' && category.isPrivate && (
          <p className={classes.warn}>
            {t('categories.family.privateWarn', { ...others, name: category.name })}
          </p>
        )}
        {error}
      </ResponsiveDialog>
    );
  }

  // Hide or Delete (for everyone, in a family), or Hide for me: asked again in the same sheet
  if (category && asking) {
    const forMe = asking === 'forMe';
    const hide = forMe || everyone(category) > 0;
    const people = family?.withYou ?? '';
    const title = forMe
      ? t('categories.family.askHideForMe', { name: category.name })
      : familyOne
        ? t(hide ? 'categories.family.askHideEveryone' : 'categories.family.askDeleteEveryone', {
            name: category.name,
            people,
          })
        : t(hide ? 'categories.sheet.askHide' : 'categories.sheet.askDelete', {
            name: category.name,
          });
    const text = forMe
      ? t('categories.family.hideForMeAsk', others)
      : familyOne
        ? hide
          ? t('categories.family.hideEveryoneAsk', {
              people: family?.WithYou,
              count: everyone(category),
            })
          : t('categories.family.deleteEveryoneAsk', others)
        : hide
          ? t('categories.sheet.hideWhy', { count: category.transactionCount })
          : t('categories.sheet.deleteText');
    return (
      <ResponsiveDialog
        opened
        onClose={onClose}
        title={title}
        footer={
          <>
            <Button variant="quiet" onClick={back}>
              {t('categories.sheet.keep')}
            </Button>
            <Button
              variant={hide ? undefined : 'danger'}
              loading={remove.isPending}
              leftSection={hide ? <IconEyeOff {...ICON} /> : <IconTrash {...ICON} />}
              onClick={() => {
                remove.mutate(
                  { id: category.id, forMe },
                  {
                    onSuccess: (removal) => {
                      notifications.show({
                        message: forMe
                          ? t('categories.family.doneHiddenForMe', { name: category.name })
                          : t(
                              removal === 'Deleted'
                                ? 'categories.done.deleted'
                                : 'categories.done.hidden',
                              { name: category.name },
                            ),
                      });
                      onClose();
                    },
                  },
                );
              }}
            >
              {forMe
                ? t('categories.family.hideForMe')
                : t(hide ? 'categories.sheet.hide' : 'categories.sheet.delete')}
            </Button>
          </>
        }
      >
        <p className={classes.dialogText}>{text}</p>
        {hide && (
          <div className={classes.facts}>
            <IconInfoCircle {...ICON} aria-hidden />
            <p>{t('categories.sheet.hideFacts')}</p>
          </div>
        )}
        {error}
      </ResponsiveDialog>
    );
  }

  const check = checkCategoryName(name, group, selfId);
  // A clash shows as soon as it's typed; an empty name only after Save
  const showCheck = !check.ok && (tried || check.error !== 'empty');
  const taken = save.error instanceof CategoryNameError;

  const submit = () => {
    setTried(true);
    if (!check.ok || busy) return;
    const clean = name.trim();
    save.mutate(
      { id: category?.id, groupId: group.id, name: clean, place, forFamily: newForFamily },
      {
        onSuccess: () => {
          const moved = category && found.group.id !== group.id;
          notifications.show({
            message: !category
              ? newForFamily
                ? t('categories.family.doneAdded', { name: clean, people: family?.withYou })
                : t('categories.done.added', { name: clean })
              : moved
                ? t('categories.done.moved', { name: clean, group: group.name })
                : t('categories.done.saved', { name: clean }),
          });
          onClose();
        },
      },
    );
  };
  const hide = category ? everyone(category) > 0 : false;

  // A new one in a family says whose it is, from the run whose + Add was tapped
  const newFor = family && !category && (
    <div className={classes.facts}>
      {newForFamily ? <IconUsers {...ICON} aria-hidden /> : <IconUser {...ICON} aria-hidden />}
      <p>
        {newForFamily
          ? t('categories.family.shareText', others)
          : t('categories.family.newMine', others)}
      </p>
    </div>
  );

  // Who has it, with Make it mine or Share with family
  const shareRow = family && category && (
    <div className={classes.removeRow}>
      <div>
        <p className={classes.removeTitle}>
          {familyOne
            ? t('categories.family.have', { people: family.WithYou })
            : t('categories.family.onlyYou')}
        </p>
        <p className={classes.removeText}>
          {familyOne
            ? t('categories.family.changeForAll', others)
            : category.isPrivate
              ? t('categories.family.privateLack', others)
              : t('categories.family.othersLack', others)}
        </p>
      </div>
      <Button
        variant="quiet"
        leftSection={familyOne ? <IconUser {...ICON} /> : <IconUsers {...ICON} />}
        onClick={() => {
          setAsking('share');
        }}
      >
        {t(familyOne ? 'categories.family.makeMine' : 'categories.family.share')}
      </Button>
    </div>
  );

  return (
    <ResponsiveDialog
      opened
      onClose={onClose}
      title={
        category
          ? t('categories.sheet.editCategory')
          : newForFamily
            ? t('categories.family.newFamilyCategory')
            : t('categories.sheet.newCategory')
      }
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            {t('categories.sheet.cancel')}
          </Button>
          <Button loading={save.isPending} onClick={submit}>
            {t(category ? 'categories.sheet.save' : 'categories.sheet.add')}
          </Button>
        </>
      }
    >
      <TextInput
        label={t('categories.sheet.name')}
        value={name}
        maxLength={MAX_NAME}
        data-autofocus={autofocus}
        onChange={(event) => {
          setName(event.currentTarget.value);
          if (taken) save.reset();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') submit();
        }}
        error={
          showCheck ? (
            <FieldMistake>
              <NameError
                check={check}
                group={group}
                onShowTwin={(twin) => {
                  showAgain(twin, group);
                }}
              />
            </FieldMistake>
          ) : taken ? (
            <FieldMistake>
              {t('categories.names.taken', { name: name.trim(), group: group.name })}
            </FieldMistake>
          ) : undefined
        }
        classNames={{ input: classes.input, error: classes.error }}
      />
      {newFor}
      <div className={classes.field}>
        <span className={classes.fieldLabel} id="category-group-label">
          {t('categories.sheet.group')}
        </span>
        <div className={pills.pills} role="radiogroup" aria-labelledby="category-group-label">
          {groupsOf(groups, group.kind)
            // A new family one goes only into the family's groups
            .filter((g) => !newForFamily || g.isFamily)
            .map((g) => (
              <UnstyledButton
                key={g.id}
                className={pills.pill}
                role="radio"
                aria-checked={g.id === group.id}
                onClick={() => {
                  if (g.id === group.id) return;
                  setGroupId(g.id);
                  setPlace(othersIn(g).length);
                  if (taken) save.reset();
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
      {category && familyOne && (
        <div className={classes.removeRow}>
          <div>
            <p className={classes.removeTitle}>{t('categories.family.hideForMe')}</p>
            <p className={classes.removeText}>{t('categories.family.hideForMeRow', others)}</p>
          </div>
          <Button
            variant="quiet"
            leftSection={<IconEyeOff {...ICON} />}
            onClick={() => {
              setAsking('forMe');
            }}
          >
            {t('categories.family.hideForMe')}
          </Button>
        </div>
      )}
      {category && (
        <div className={classes.removeRow}>
          <div>
            <p className={classes.removeTitle}>
              {familyOne
                ? t(
                    hide
                      ? 'categories.family.hideForEveryone'
                      : 'categories.family.deleteForEveryone',
                  )
                : t(hide ? 'categories.sheet.hideCategory' : 'categories.sheet.deleteCategory')}
            </p>
            <p className={classes.removeText}>
              {familyOne
                ? hide
                  ? t('categories.family.everyoneUsed', {
                      people: family?.WithYou,
                      count: everyone(category),
                    })
                  : t('categories.family.nobodyUsed', others)
                : hide
                  ? t('categories.sheet.hideWhy', { count: category.transactionCount })
                  : t('categories.sheet.deleteWhy')}
            </p>
          </div>
          <Button
            variant={hide ? 'quiet' : 'danger-quiet'}
            leftSection={hide ? <IconEyeOff {...ICON} /> : <IconTrash {...ICON} />}
            onClick={() => {
              setAsking('remove');
            }}
          >
            {t(hide ? 'categories.sheet.hide' : 'categories.sheet.delete')}
          </Button>
        </div>
      )}
      {error}
    </ResponsiveDialog>
  );
}
