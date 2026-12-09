import { ActionIcon, Button, Title, UnstyledButton } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconChevronDown,
  IconEye,
  IconEyeOff,
  IconLock,
  IconPencil,
  IconPlus,
  IconUser,
  IconUsers,
  IconX,
} from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { CategoryKind } from '../../features/categories/categoriesApi';
import classes from '../../features/categories/Categories.module.css';
import { openGroups, readOpen, writeOpen } from '../../features/categories/openGroups';
import { FAMILY } from '../../features/family/whose';
import { Initial } from '../../features/family/WhoseLens';
import pills from '../../shared/ui/Pills.module.css';
import { cx } from '../../shared/ui/cx';
import { PARTNER, type ProtoCategory, type ProtoGroup, type Share } from './data';
import f from './FamilyCategories.module.css';
import { ProtoCategorySheet, type CategoryTarget } from './ProtoCategorySheet';
import { ProtoGroupSheet, type GroupTarget } from './ProtoGroupSheet';
import { COUPLE, groupsOf, hiddenOf, shownOf, type Variant } from './rules';
import { useStore } from './storeContext';

const WIDE_QUERY = '(min-width: 75em)';

/** Which set Variant 3 shows: the family's or only yours. */
type View = Share;

/** What a variant shows of a group: every category, or (Variant 3) only those of the set picked. */
function inView(variant: Variant, inFamily: boolean, view: View) {
  const all = !inFamily || variant !== 'switch';
  return {
    group: (g: ProtoGroup) => all || g.share === 'Family' || view === 'Mine',
    category: (c: ProtoCategory) => all || c.share === view,
  };
}

function usePreview() {
  const { t } = useTranslation();
  return (names: string[]) => {
    if (names.length === 0) return t('categories.none');
    if (names.length === 1) return names[0];
    if (names.length <= 4)
      return t('categories.previewAll', {
        first: names.slice(0, -1).join(', '),
        last: names.at(-1),
      });
    return t('categories.previewMore', {
      first: names.slice(0, 3).join(', '),
      count: names.length - 3,
    });
  };
}

interface Editing {
  onCategory: (target: CategoryTarget) => void;
  onGroup: (target: GroupTarget) => void;
}

/** A category's tag: Variant 1 marks the ones only yours; a private one has a lock; a hidden one is quiet. */
function Tag({ category, editing }: { category: ProtoCategory; editing: Editing }) {
  const { variant, inFamily } = useStore();
  const mine = inFamily && variant === 'marked' && category.share === 'Mine' && !category.isPrivate;
  const hiddenFor = category.hidden === 'me' && inFamily ? ', hidden only for you' : ', hidden';
  const label = category.hidden
    ? `${category.name}${hiddenFor}`
    : `${category.name}${mine ? ', only yours' : ''}${category.isPrivate && inFamily ? ', private' : ''}${category.isNew ? ', new from the family' : ''}`;
  return (
    <li>
      <UnstyledButton
        className={cx(
          classes.tag,
          category.hidden && classes.hiddenTag,
          category.isNew && f.newTag,
        )}
        aria-label={label}
        onClick={() => {
          editing.onCategory({ categoryId: category.id });
        }}
      >
        {category.hidden && <IconEyeOff size={16} stroke={1.7} aria-hidden />}
        {!category.hidden && mine && (
          <IconUser className={f.mark} size={16} stroke={1.7} aria-hidden />
        )}
        {!category.hidden && category.isPrivate && inFamily && (
          <IconLock className={f.mark} size={16} stroke={1.7} aria-hidden />
        )}
        {category.name}
        {category.hidden === 'me' && inFamily && <span className={f.newWord}>for you</span>}
        {category.isNew && <span className={f.newWord}>new</span>}
      </UnstyledButton>
    </li>
  );
}

function AddTag({
  group,
  share,
  label,
  editing,
}: {
  group: ProtoGroup;
  share?: Share;
  label?: string;
  editing: Editing;
}) {
  const { t } = useTranslation();
  return (
    <li>
      <UnstyledButton
        className={cx(classes.tag, classes.addTag)}
        aria-label={
          share === 'Mine'
            ? `${label ?? 'Add a category only for you'}, in ${group.name}`
            : t('categories.edit.addTo', { group: group.name })
        }
        onClick={() => {
          editing.onCategory({ newIn: group.id, share });
        }}
      >
        <IconPlus size={16} stroke={1.7} aria-hidden />
        {label ?? t('categories.edit.add')}
      </UnstyledButton>
    </li>
  );
}

/**
 * A group's tags. Variant 2 splits them in two runs, the family's and only yours, each with its own + Add; Variant 3
 * shows those of the set picked; Variant 1 all of them, the ones only yours marked.
 */
function Tags({
  group,
  id,
  animate,
  editing,
  view,
}: {
  group: ProtoGroup;
  id?: string;
  animate?: boolean;
  editing: Editing;
  view: View;
}) {
  const { variant, inFamily } = useStore();
  const show = inView(variant, inFamily, view);
  const shown = shownOf(group).filter(show.category);
  const hidden = hiddenOf(group).filter(show.category);
  const listClass = cx(classes.tags, animate && classes.tagsIn);

  if (inFamily && variant === 'runs' && group.share === 'Family') {
    const family = shown.filter((c) => c.share === 'Family');
    const mine = shown.filter((c) => c.share === 'Mine');
    return (
      <div className={cx(f.runs, animate && classes.tagsIn)} id={id}>
        <div className={f.run}>
          <p className={f.runLabel}>
            <Initial who={FAMILY} people={COUPLE} size="sm" />
            The family’s: {PARTNER} has them too
          </p>
          <ul className={cx(classes.tags, f.runTags)}>
            {family.map((c) => (
              <Tag key={c.id} category={c} editing={editing} />
            ))}
            <AddTag group={group} share="Family" editing={editing} />
          </ul>
        </div>
        <div className={f.run}>
          <p className={f.runLabel}>
            <IconUser size={16} stroke={1.7} aria-hidden />
            Only yours
          </p>
          <ul className={cx(classes.tags, f.runTags)}>
            {mine.map((c) => (
              <Tag key={c.id} category={c} editing={editing} />
            ))}
            <AddTag
              group={group}
              share="Mine"
              label={mine.length ? undefined : 'Add one only for you'}
              editing={editing}
            />
            {hidden.map((c) => (
              <Tag key={c.id} category={c} editing={editing} />
            ))}
          </ul>
        </div>
      </div>
    );
  }

  return (
    <ul className={listClass} id={id}>
      {shown.map((c) => (
        <Tag key={c.id} category={c} editing={editing} />
      ))}
      <AddTag
        group={group}
        share={inFamily && variant === 'switch' ? view : undefined}
        editing={editing}
      />
      {hidden.map((c) => (
        <Tag key={c.id} category={c} editing={editing} />
      ))}
    </ul>
  );
}

/** A group's name, with the person mark when it's only yours (Variants 1 and 2). */
function GroupName({ group }: { group: ProtoGroup }) {
  const { variant, inFamily } = useStore();
  if (!inFamily || variant === 'switch' || group.share === 'Family') return <>{group.name}</>;
  return (
    <span className={f.nameWithMark}>
      {group.name}
      <IconUser className={f.mark} size={16} stroke={1.7} aria-label="only yours" />
    </span>
  );
}

/** After joining a family: what it added to your set and what it linked (Q-016, "joining adds"). */
function JoinedNote() {
  const { joined, closeJoined, groups } = useStore();
  if (!joined) return null;
  const added = groups.flatMap((g) => g.categories.filter((c) => c.isNew).map((c) => c.name));
  const linked = groups
    .filter((g) => !g.hidden)
    .flatMap((g) => g.categories)
    .filter((c) => c.share === 'Family' && !c.isNew).length;
  return (
    <div className={f.joined} role="status">
      <IconUsers size={20} stroke={1.7} aria-hidden />
      <div className={f.joinedText}>
        <p>
          You’re in {PARTNER}’s family now: {added.join(' and ')} came with it, marked new.
        </p>
        <p>
          {linked} of yours are the same as the family’s and are kept in step now. The ones only you
          had stay only yours, until you share them.
        </p>
      </div>
      <ActionIcon variant="subtle" color="gray" aria-label="Close" onClick={closeJoined}>
        <IconX size={20} stroke={1.7} />
      </ActionIcon>
    </div>
  );
}

/** Variant 3: whose set the page shows, with how many each has. */
function SetSwitch({ view, setView }: { view: View; setView: (view: View) => void }) {
  const { groups } = useStore();
  const shown = groups.filter((g) => !g.hidden).flatMap(shownOf);
  const count = (share: Share) => shown.filter((c) => c.share === share).length;
  return (
    <div className={f.switchRow}>
      <div className={pills.pills} role="radiogroup" aria-label="Whose categories">
        {(['Family', 'Mine'] as const).map((share) => (
          <UnstyledButton
            key={share}
            className={pills.pill}
            role="radio"
            aria-checked={view === share}
            onClick={() => {
              setView(share);
            }}
          >
            {share === 'Family' ? 'The family’s' : 'Only mine'}
            <span className={f.pillCount}>{count(share)}</span>
          </UnstyledButton>
        ))}
      </div>
      <span className={f.who}>
        {view === 'Family' ? (
          <>
            <Initial who={FAMILY} people={COUPLE} size="sm" />
            You and {PARTNER} both have these: a change is for both
          </>
        ) : (
          <>
            <IconUser size={16} stroke={1.7} aria-hidden />
            Only you have these: {PARTNER} doesn’t
          </>
        )}
      </span>
    </div>
  );
}

function KindFooter({ kind, view, editing }: { kind: CategoryKind; view: View; editing: Editing }) {
  const { t } = useTranslation();
  const { groups, showGroup, variant, inFamily } = useStore();
  const show = inView(variant, inFamily, view);
  const hidden = groups.filter((g) => g.kind === kind && g.hidden && show.group(g));
  const viewShare = inFamily && variant === 'switch' ? view : undefined;
  return (
    <>
      {hidden.length > 0 && (
        <ul className={classes.list}>
          {hidden.map((g) => (
            <li key={g.id} className={classes.hiddenRow}>
              <IconEyeOff size={20} stroke={1.7} aria-hidden />
              <span className={classes.hiddenName}>{g.name}</span>
              <span className={classes.hiddenLabel}>
                {g.hidden === 'me' && inFamily
                  ? 'Hidden for you'
                  : t('categories.edit.hiddenGroup')}
              </span>
              <Button
                variant="quiet"
                leftSection={<IconEye size={20} stroke={1.7} />}
                aria-label={t('categories.edit.showAgainOf', { name: g.name })}
                onClick={() => {
                  showGroup(g.id);
                  notifications.show({ message: t('categories.done.groupBack', { name: g.name }) });
                }}
              >
                {t('categories.edit.show')}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <UnstyledButton
        className={classes.addGroup}
        onClick={() => {
          editing.onGroup({ newKind: kind, share: viewShare });
        }}
      >
        <IconPlus size={20} stroke={1.7} aria-hidden />
        {t(`categories.edit.addGroup.${kind}`)}
      </UnstyledButton>
    </>
  );
}

/**
 * The Categories page (F-015, F-029) with F-035's Family and Mine, in one of three variants. In a family: Variant 1
 * marks what is only yours; Variant 2 splits each group's tags in two runs; Variant 3 switches between the family's set
 * and yours. Without a family, the page is as today.
 */
export function ProtoCategoriesPage() {
  const { t } = useTranslation();
  const { groups: all, variant, inFamily } = useStore();
  const isWide = useMediaQuery(WIDE_QUERY, false, { getInitialValueInEffect: false });
  const [stored, setStored] = useState(readOpen);
  const [fresh, setFresh] = useState<string>();
  const [category, setCategory] = useState<CategoryTarget>();
  const [group, setGroup] = useState<GroupTarget>();
  const [sheetKey, setSheetKey] = useState(0);
  const [view, setView] = useState<View>('Family');

  const show = inView(variant, inFamily, view);
  const groups = all.filter((g) => !g.hidden && show.group(g));
  const shownIn = (g: ProtoGroup) => shownOf(g).filter(show.category);
  const total = groups.reduce((sum, g) => sum + shownIn(g).length, 0);
  const onlyYours = all
    .filter((g) => !g.hidden)
    .flatMap(shownOf)
    .filter((c) => c.share === 'Mine').length;
  const summary =
    t('categories.summary', {
      categories: t('categories.count', { count: total }),
      groups: t('categories.groupCount', { count: groups.length }),
    }) + (inFamily && variant !== 'switch' ? `, ${String(onlyYours)} only yours` : '');

  const open = openGroups(
    stored,
    groups.map((g) => g.id),
  );
  const setOpen = (next: string[], opened?: string) => {
    setStored(next);
    writeOpen(next);
    setFresh(opened);
  };
  const editing: Editing = {
    onCategory: (target) => {
      setSheetKey(sheetKey + 1);
      setCategory(target);
    },
    onGroup: (target) => {
      setSheetKey(sheetKey + 1);
      setGroup(target);
    },
  };
  const footer = (kind: CategoryKind) => <KindFooter kind={kind} view={view} editing={editing} />;
  const props = { groups, summary, open, setOpen, fresh, editing, footer, view, shownIn };

  return (
    <>
      <header className={classes.head}>
        <Title order={1}>{t('nav.categories')}</Title>
      </header>
      {inFamily && <JoinedNote />}
      {inFamily && variant === 'switch' && <SetSwitch view={view} setView={setView} />}
      {isWide ? <GroupsBeside {...props} /> : <FoldingGroups {...props} />}
      {category && (
        <ProtoCategorySheet
          key={sheetKey}
          target={category}
          onClose={() => {
            setCategory(undefined);
          }}
        />
      )}
      {group && (
        <ProtoGroupSheet
          key={sheetKey}
          target={group}
          onClose={() => {
            setGroup(undefined);
          }}
        />
      )}
    </>
  );
}

interface GroupsProps {
  groups: ProtoGroup[];
  summary: string;
  open: string[];
  setOpen: (open: string[], opened?: string) => void;
  fresh?: string;
  editing: Editing;
  footer: (kind: CategoryKind) => ReactNode;
  view: View;
  shownIn: (group: ProtoGroup) => ProtoCategory[];
}

function FoldingGroups({
  groups,
  summary,
  open,
  setOpen,
  fresh,
  editing,
  footer,
  view,
  shownIn,
}: GroupsProps) {
  const { t } = useTranslation();
  const preview = usePreview();
  const allFolded = open.length === 0;
  const expenses = groupsOf(groups, 'Expense');
  const expenseCount = expenses.reduce((sum, g) => sum + shownIn(g).length, 0);

  const renderGroup = (group: ProtoGroup) => {
    const isOpen = open.includes(group.id);
    const tagsId = `category-group-${group.id}`;
    const names = shownIn(group).map((c) => c.name);
    return (
      <section
        key={group.id}
        className={classes.group}
        data-kind={group.kind}
        data-folded={isOpen ? undefined : true}
      >
        <div className={classes.headingRow}>
          <h2 className={classes.groupHeading}>
            <UnstyledButton
              className={classes.groupButton}
              aria-expanded={isOpen}
              aria-controls={isOpen ? tagsId : undefined}
              onClick={() => {
                setOpen(
                  isOpen ? open.filter((id) => id !== group.id) : [...open, group.id],
                  isOpen ? undefined : group.id,
                );
              }}
            >
              <span className={classes.groupText}>
                <span className={classes.groupName}>
                  <GroupName group={group} />
                </span>
                {!isOpen && <span className={classes.preview}>{preview(names)}</span>}
              </span>
              <span className={cx(classes.count, classes.num)}>{names.length}</span>
              <IconChevronDown className={classes.chevron} size={20} stroke={1.7} aria-hidden />
            </UnstyledButton>
          </h2>
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={t('categories.edit.groupOf', { name: group.name })}
            onClick={() => {
              editing.onGroup({ groupId: group.id });
            }}
          >
            <IconPencil size={20} stroke={1.7} />
          </ActionIcon>
        </div>
        {isOpen && (
          <Tags
            group={group}
            id={tagsId}
            animate={fresh === group.id}
            editing={editing}
            view={view}
          />
        )}
      </section>
    );
  };

  return (
    <>
      <div className={classes.bar}>
        <span>{summary}</span>
        <UnstyledButton
          className={classes.textLink}
          onClick={() => {
            setOpen(allFolded ? groups.map((g) => g.id).reverse() : []);
          }}
        >
          {allFolded ? t('categories.expandAll') : t('categories.collapseAll')}
        </UnstyledButton>
      </div>
      {groupsOf(groups, 'Income').map(renderGroup)}
      {footer('Income')}
      <p className={classes.kindLabel}>
        <span>{t('categories.expenses')}</span>
        <span className={classes.num}>{t('categories.count', { count: expenseCount })}</span>
      </p>
      {expenses.map(renderGroup)}
      {footer('Expense')}
    </>
  );
}

function GroupsBeside({
  groups,
  summary,
  open,
  setOpen,
  fresh,
  editing,
  footer,
  view,
  shownIn,
}: GroupsProps) {
  const { t } = useTranslation();
  const { variant, inFamily } = useStore();
  const preview = usePreview();
  const group = groups.find((g) => g.id === open.at(-1)) ?? groups[0];
  if (!group) return null;
  const kindWord = t(`categories.kind.${group.kind}`);
  const count = t('categories.count', { count: shownIn(group).length });
  const onlyYours = inFamily && variant !== 'switch' && group.share === 'Mine';

  const button = (g: ProtoGroup) => (
    <li key={g.id}>
      <UnstyledButton
        className={classes.indexButton}
        aria-current={g.id === group.id}
        onClick={() => {
          setOpen([g.id], g.id);
        }}
      >
        <span className={classes.groupText}>
          <span className={classes.groupName}>
            <GroupName group={g} />
          </span>
          <span className={classes.preview}>{preview(shownIn(g).map((c) => c.name))}</span>
        </span>
      </UnstyledButton>
    </li>
  );
  const expenses = groupsOf(groups, 'Expense');

  return (
    <>
      <p className={classes.intro}>{t('categories.intro', { summary })}</p>
      <div className={classes.beside}>
        <nav aria-label={t('categories.groups')}>
          <ul className={classes.list}>{groupsOf(groups, 'Income').map(button)}</ul>
          {footer('Income')}
          <p className={classes.indexLabel}>
            <span>{t('categories.expenses')}</span>
            <span className={classes.num}>
              {t('categories.groupCount', { count: expenses.length })}
            </span>
          </p>
          <ul className={classes.list}>{expenses.map(button)}</ul>
          {footer('Expense')}
        </nav>
        <section
          key={`${group.id}-${view}`}
          className={cx(classes.detail, fresh === group.id && classes.detailIn)}
          data-kind={group.kind}
          aria-labelledby="category-group-title"
          aria-live="polite"
        >
          <p className={classes.kindLine}>
            {group.name === kindWord ? count : t('categories.kindLine', { kind: kindWord, count })}
            {onlyYours && `. Only yours: ${PARTNER} doesn’t have this group`}
          </p>
          <div className={classes.detailHead}>
            <Title order={2} id="category-group-title" className={classes.detailTitle}>
              <GroupName group={group} />
            </Title>
            <Button
              variant="quiet"
              leftSection={<IconPencil size={20} stroke={1.7} />}
              onClick={() => {
                editing.onGroup({ groupId: group.id });
              }}
            >
              {t('categories.edit.group')}
            </Button>
          </div>
          <Tags group={group} editing={editing} view={view} />
        </section>
      </div>
    </>
  );
}
