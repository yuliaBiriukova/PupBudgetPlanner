import { Button, TextInput, UnstyledButton } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconEyeOff, IconTrash, IconUser, IconUsers } from '@tabler/icons-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import pills from '../../shared/ui/Pills.module.css';
import { ResponsiveDialog } from '../../shared/ui/ResponsiveDialog';
import { useDesktopAutofocus } from '../../shared/ui/useDesktopAutofocus';
import {
  CategoryNameError,
  useRemoveGroup,
  useSaveGroup,
  useShareGroup,
  type CategoryGroup,
  type CategoryKind,
  type Share,
} from './categoriesApi';
import classes from './CategorySheets.module.css';
import { checkGroupName, groupRemoval, groupsOf } from './categoryRules';
import { useFamilyHere } from './familyPeople';
import { FieldMistake } from './FieldMistake';
import { PlaceList } from './PlaceList';

/** A group to change, or a new one of a kind. */
export type GroupTarget = { groupId: string } | { newKind: CategoryKind };

const MAX_NAME = 50;
const KINDS: readonly CategoryKind[] = ['Income', 'Expense'];

/** What removing a group does, or why it can't go yet. */
function RemoveGroupText({ group, groups }: { group: CategoryGroup; groups: CategoryGroup[] }) {
  const { t } = useTranslation();
  const removal = groupRemoval(group, groups);
  return (
    <p className={classes.dialogText}>
      {'cannot' in removal
        ? removal.cannot === 'last'
          ? t(`categories.sheet.groupLast.${group.kind}`)
          : t('categories.sheet.groupInUse', { count: removal.shown })
        : t(
            removal.can === 'delete'
              ? 'categories.sheet.groupDelete'
              : 'categories.sheet.groupHide',
          )}
    </p>
  );
}

const ICON = { size: 20, stroke: 1.7 } as const;

/**
 * A group's sheet (F-029): its name (and kind when new), its place among the groups of its kind, and at the end
 * Delete or Hide when it can go, otherwise why not. A new group starts at the end of its kind.
 *
 * In a family (F-035): a new group is the family's; a row says who has it, with *Make it mine* or *Share with family*
 * (with its categories, but the private ones), asked again; a Family one has *Hide for me* (with its categories) and
 * *Remove for everyone* once it can go.
 */
export function GroupSheet({
  target,
  groups,
  onClose,
}: {
  target: GroupTarget;
  groups: CategoryGroup[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const family = useFamilyHere();
  // As it was when the sheet opened: it stays so while the page fetches the change and the sheet closes
  const [group] = useState(() =>
    'groupId' in target ? groups.find((g) => g.id === target.groupId) : undefined,
  );
  const [kind, setKind] = useState<CategoryKind>(
    group?.kind ?? ('newKind' in target ? target.newKind : 'Expense'),
  );
  const others = groupsOf(groups, kind).filter((g) => g.id !== group?.id);
  const [name, setName] = useState(group?.name ?? '');
  const [place, setPlace] = useState(() => {
    const at = group ? groupsOf(groups, group.kind).findIndex((g) => g.id === group.id) : -1;
    return at >= 0 ? at : others.length;
  });
  const [tried, setTried] = useState(false);
  const [asking, setAsking] = useState<'share' | 'forMe' | 'remove'>();
  const autofocus = useDesktopAutofocus();
  const save = useSaveGroup();
  const remove = useRemoveGroup();
  const share = useShareGroup();

  const removal = group ? groupRemoval(group, groups) : undefined;
  const can = removal && 'can' in removal ? removal.can : undefined;
  const error =
    (save.isError && !(save.error instanceof CategoryNameError)) ||
    remove.isError ||
    share.isError ? (
      <p className={classes.formError} role="alert">
        {t('categories.errors.save')}
      </p>
    ) : null;
  const familyOne = Boolean(family && group?.isFamily);
  const whom = family ? { others: family.others, count: family.count } : { others: '', count: 1 };
  const back = () => {
    setAsking(undefined);
  };

  // Share with family or Make it mine, asked again (F-035)
  if (group && asking === 'share') {
    const to: Share = familyOne ? 'Mine' : 'Family';
    const own = group.categories
      .filter((c) => c.isPrivate && !c.isHidden)
      .map((c) => `“${c.name}”`);
    return (
      <ResponsiveDialog
        opened
        onClose={onClose}
        title={t(to === 'Family' ? 'categories.family.askShare' : 'categories.family.askMine', {
          name: group.name,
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
                  { id: group.id, to },
                  {
                    onSuccess: () => {
                      notifications.show({
                        message: t(
                          to === 'Family'
                            ? 'categories.family.doneShared'
                            : 'categories.family.doneMine',
                          { name: group.name },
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
            ? t('categories.family.groupMine', whom)
            : t('categories.family.groupShare', whom)}
          {to === 'Family' &&
            own.length > 0 &&
            ` ${t('categories.family.groupSharePrivate', { names: own.join(', '), count: own.length })}`}
        </p>
        {to === 'Family' && group.isPrivate && (
          <p className={classes.warn}>
            {t('categories.family.privateWarn', { ...whom, name: group.name })}
          </p>
        )}
        {error}
      </ResponsiveDialog>
    );
  }

  // Hide for me, with its categories (F-035)
  if (group && asking === 'forMe') {
    return (
      <ResponsiveDialog
        opened
        onClose={onClose}
        title={t('categories.family.askHideForMe', { name: group.name })}
        footer={
          <>
            <Button variant="quiet" onClick={back}>
              {t('categories.sheet.keep')}
            </Button>
            <Button
              leftSection={<IconEyeOff {...ICON} />}
              loading={remove.isPending}
              onClick={() => {
                remove.mutate(
                  { id: group.id, forMe: true },
                  {
                    onSuccess: () => {
                      notifications.show({
                        message: t('categories.family.doneHiddenForMe', { name: group.name }),
                      });
                      onClose();
                    },
                  },
                );
              }}
            >
              {t('categories.family.hideForMe')}
            </Button>
          </>
        }
      >
        <p className={classes.dialogText}>{t('categories.family.groupHideForMeAsk', whom)}</p>
        {error}
      </ResponsiveDialog>
    );
  }

  if (group && asking === 'remove' && can) {
    const icon =
      can === 'delete' ? (
        <IconTrash size={20} stroke={1.7} />
      ) : (
        <IconEyeOff size={20} stroke={1.7} />
      );
    return (
      <ResponsiveDialog
        opened
        onClose={onClose}
        title={t(
          can === 'delete' ? 'categories.sheet.askDeleteGroup' : 'categories.sheet.askHideGroup',
          { name: group.name },
        )}
        footer={
          <>
            <Button variant="quiet" onClick={back}>
              {t('categories.sheet.keep')}
            </Button>
            <Button
              variant={can === 'delete' ? 'danger' : undefined}
              leftSection={icon}
              loading={remove.isPending}
              onClick={() => {
                remove.mutate(
                  { id: group.id },
                  {
                    onSuccess: (done) => {
                      notifications.show({
                        message: t(
                          done === 'Deleted'
                            ? 'categories.done.groupDeleted'
                            : 'categories.done.groupHidden',
                          { name: group.name },
                        ),
                      });
                      onClose();
                    },
                  },
                );
              }}
            >
              {t(can === 'delete' ? 'categories.sheet.delete' : 'categories.sheet.hide')}
            </Button>
          </>
        }
      >
        {familyOne ? (
          <p className={classes.dialogText}>
            {t('categories.family.groupGoes', { people: family?.withYou })}
          </p>
        ) : (
          <RemoveGroupText group={group} groups={groups} />
        )}
        {error}
      </ResponsiveDialog>
    );
  }

  const check = checkGroupName(name, groups, group?.id);
  const showCheck = !check.ok && (tried || check.error !== 'empty');
  const taken = save.error instanceof CategoryNameError;

  const submit = () => {
    setTried(true);
    if (!check.ok || save.isPending) return;
    const clean = name.trim();
    save.mutate(
      // A new group in a family is the family's (F-035)
      { id: group?.id, kind, name: clean, place, forFamily: Boolean(family) && !group },
      {
        onSuccess: () => {
          notifications.show({
            message: t(group ? 'categories.done.groupSaved' : 'categories.done.groupAdded', {
              name: clean,
            }),
          });
          onClose();
        },
      },
    );
  };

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
          <Button loading={save.isPending} onClick={submit}>
            {t(group ? 'categories.sheet.save' : 'categories.sheet.add')}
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
              {check.error === 'taken'
                ? t('categories.names.groupTaken', { name: check.twin })
                : t('categories.names.empty')}
            </FieldMistake>
          ) : taken ? (
            <FieldMistake>{t('categories.names.groupTaken', { name: name.trim() })}</FieldMistake>
          ) : undefined
        }
        classNames={{ input: classes.input, error: classes.error }}
      />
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
      {family && !group && (
        <div className={classes.facts}>
          <IconUsers {...ICON} aria-hidden />
          <p>{t('categories.family.shareText', whom)}</p>
        </div>
      )}
      <PlaceList
        label={t(`categories.sheet.placeAmong.${kind}`)}
        names={others}
        current={name.trim() || t('categories.sheet.newGroup')}
        place={place}
        setPlace={setPlace}
      />
      {family && group && (
        <div className={classes.removeRow}>
          <div>
            <p className={classes.removeTitle}>
              {familyOne
                ? t('categories.family.have', { people: family.WithYou })
                : t('categories.family.onlyYou')}
            </p>
            <p className={classes.removeText}>
              {familyOne
                ? t('categories.family.changeForAll', whom)
                : t('categories.family.othersLack', whom)}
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
      )}
      {group &&
        familyOne &&
        !group.isHidden &&
        !(removal && 'cannot' in removal && removal.cannot === 'last') && (
          <div className={classes.removeRow}>
            <div>
              <p className={classes.removeTitle}>{t('categories.family.hideForMe')}</p>
              <p className={classes.removeText}>{t('categories.family.groupHideForMeRow', whom)}</p>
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
      {group && (
        <div className={classes.removeRow}>
          <div>
            <p className={classes.removeTitle}>
              {familyOne
                ? t('categories.family.removeForEveryone')
                : t('categories.sheet.removeGroup')}
            </p>
            <div className={classes.removeText}>
              <RemoveGroupText group={group} groups={groups} />
            </div>
          </div>
          {can && (
            <Button
              variant={can === 'delete' ? 'danger-quiet' : 'quiet'}
              leftSection={
                can === 'delete' ? (
                  <IconTrash size={20} stroke={1.7} />
                ) : (
                  <IconEyeOff size={20} stroke={1.7} />
                )
              }
              onClick={() => {
                setAsking('remove');
              }}
            >
              {t(can === 'delete' ? 'categories.sheet.delete' : 'categories.sheet.hide')}
            </Button>
          )}
        </div>
      )}
      {error}
    </ResponsiveDialog>
  );
}
