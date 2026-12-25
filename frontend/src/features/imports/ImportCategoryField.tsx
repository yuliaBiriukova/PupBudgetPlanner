import { Skeleton, TextInput, UnstyledButton } from '@mantine/core';
import { IconCheck, IconChevronDown, IconPlus, IconSearch } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { categoriesQuery } from '../categories/categoriesApi';
import { ErrorBanner } from '../settings/SettingsPage';
import { Picker } from '../transactions/Picker';
import { KEEP_FORM_OPEN } from '../transactions/transactionForm';
import form from '../transactions/TransactionForm.module.css';
import type { MissingCategory } from './importsApi';
import classes from './Imports.module.css';

const ICON = { size: 20, stroke: 1.7, 'aria-hidden': true } as const;

interface ImportCategoryFieldProps {
  missing: MissingCategory;
  /** The selected category's id, null for a new one, undefined until the person selects. */
  value: string | null | undefined;
  onChange: (value: string | null) => void;
}

/**
 * Where a category of the file goes (F-040): the form's list of categories (a dropdown, or a sheet on the phone) with
 * creating it first, then the person's shown categories of the same kind.
 */
export function ImportCategoryField({ missing, value, onChange }: ImportCategoryFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const categories = useQuery(categoriesQuery);
  const mine = (categories.data?.groups ?? []).filter(
    (group) => group.kind === missing.kind && !group.isHidden,
  );
  const selected = mine.flatMap((group) => group.categories).find((c) => c.id === value);
  const shown =
    value === null
      ? t('imports.newIn', { group: missing.group })
      : (selected?.name ?? t('imports.selectCategory'));

  const close = () => {
    setOpen(false);
    setQuery('');
  };
  const q = query.trim().toLowerCase();
  const groups = mine
    .map((group) => ({
      id: group.id,
      name: group.name,
      items: group.categories.filter(
        (c) =>
          !c.isHidden && (c.name.toLowerCase().includes(q) || group.name.toLowerCase().includes(q)),
      ),
    }))
    .filter((group) => group.items.length > 0);
  const item = (to: string | null, text: string, icon?: ReactNode) => (
    <UnstyledButton
      className={form.listItem}
      aria-pressed={value === to}
      onClick={() => {
        onChange(to);
        close();
      }}
      {...KEEP_FORM_OPEN}
    >
      {icon}
      <span className={classes.optionName}>{text}</span>
      {value === to && <IconCheck {...ICON} />}
    </UnstyledButton>
  );

  return (
    <Picker
      opened={open}
      onClose={close}
      title={t('imports.categoryFor', { category: missing.category })}
      tall
      listHeight={272}
      top={
        <TextInput
          type="search"
          aria-label={t('transactions.form.searchCategories')}
          placeholder={t('transactions.form.searchCategories')}
          value={query}
          onChange={(event) => {
            setQuery(event.currentTarget.value);
          }}
          leftSection={<IconSearch {...ICON} />}
          classNames={{ input: form.searchInput }}
          autoComplete="off"
          data-autofocus
          {...KEEP_FORM_OPEN}
        />
      }
      target={
        <UnstyledButton
          className={classes.field}
          data-empty={value === undefined || undefined}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`${missing.category}: ${shown}`}
          onClick={() => {
            setOpen(!open);
          }}
        >
          <span>{shown}</span>
          <IconChevronDown size={16} stroke={1.7} aria-hidden />
        </UnstyledButton>
      }
    >
      {categories.isPending && (
        <div
          className={classes.optionsNote}
          role="status"
          aria-busy="true"
          aria-label={t('imports.loadingCategories')}
        >
          <Skeleton height={28} radius="sm" />
          <Skeleton height={28} radius="sm" />
          <Skeleton height={28} radius="sm" />
        </div>
      )}
      {/* Without their own to compare with, creating one could double a category they have */}
      {categories.isError && (
        <div className={classes.optionsNote}>
          <ErrorBanner
            text={t('imports.errors.categories')}
            onRetry={() => {
              void categories.refetch();
            }}
          />
        </div>
      )}
      {categories.data && (
        <>
          {item(
            null,
            t('imports.create', { category: missing.category, group: missing.group }),
            <IconPlus {...ICON} />,
          )}
          {groups.map((group) => (
            <div key={group.id}>
              <h3 className={form.listHeading} id={`${id}-${group.id}`}>
                {group.name}
              </h3>
              <ul className={form.list} aria-labelledby={`${id}-${group.id}`}>
                {group.items.map((category) => (
                  <li key={category.id}>{item(category.id, category.name)}</li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
    </Picker>
  );
}
