import { Button, Select, Skeleton, Title, UnstyledButton } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconPencil, IconPlus, IconRotate2 } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import pills from '../../shared/ui/Pills.module.css';
import { cx } from '../../shared/ui/cx';
import { accountsQuery } from '../accounts/accountsApi';
import budget from '../budget/Budget.module.css';
import { categoriesQuery } from '../categories/categoriesApi';
import settings from '../settings/Settings.module.css';
import { ErrorBanner, Section } from '../settings/SettingsPage';
import { ResponsiveDialog } from '../../shared/ui/ResponsiveDialog';
import { today } from '../transactions/days';
import { TaxDialog } from './TaxDialog';
import { esvIn, uah } from './taxes';
import classes from './Taxes.module.css';
import { taxErrorOf, taxesQuery, useChangeTaxes, type Tax, type TaxSettings } from './taxesApi';

/**
 * Taxes (F-039, the final prototype approved on the canvas `f039-fop-taxes`, round 4): a page of its own after
 * Accounts, laid out like Settings. *What you pay*: the taxes as a small table, a row opening the tax's dialog, or the
 * Ukrainian preset while there are none; then *What is taxed*, the tax category and *Start over*.
 */
export function TaxesPage() {
  const { t } = useTranslation();
  const taxes = useQuery(taxesQuery);
  const head = (
    <header className={settings.head}>
      <Title order={1}>{t('taxes.title')}</Title>
    </header>
  );

  if (taxes.isPending) {
    return (
      <>
        {head}
        <div role="status" aria-busy="true" aria-label={t('taxes.loading')}>
          {[120, 140].map((width) => (
            <div key={width} className={settings.section}>
              <div>
                <Skeleton height={18} width={width} radius="sm" />
                <Skeleton height={14} width={200} radius="sm" mt={10} />
              </div>
              <Skeleton height={156} radius="md" maw={480} />
            </div>
          ))}
        </div>
      </>
    );
  }

  if (taxes.isError) {
    return (
      <>
        {head}
        <ErrorBanner
          text={t('taxes.loadError')}
          onRetry={() => {
            void taxes.refetch();
          }}
        />
      </>
    );
  }

  return (
    <>
      {head}
      <div className={settings.page}>
        <TaxesSections settings={taxes.data} />
      </div>
    </>
  );
}

function TaxesSections({ settings: state }: { settings: TaxSettings }) {
  const { t } = useTranslation();
  const change = useChangeTaxes();
  const [editing, setEditing] = useState<{ tax?: Tax; key: number } | null>(null);
  const [opens, setOpens] = useState(0);
  const open = (tax?: Tax) => {
    setOpens(opens + 1);
    setEditing({ tax, key: opens + 1 });
  };
  const failed = (kind: 'preset' | 'taxed' | 'category' | 'reset') => () => {
    notifications.show({ color: 'red', message: t(taxErrorOf(kind)) });
  };
  // Reset asks first, and empties the Taxes jar: its money stays on the account, in no month's budget (owner,
  // 2026-12-18, canvas round 8)
  const [asking, setAsking] = useState(false);
  const inJar = state.quarters
    .filter((quarter) => quarter.closedOn == null)
    .reduce((sum, quarter) => sum + quarter.left, 0);
  const reset = () => {
    change.mutate(
      { kind: 'reset' },
      {
        onSuccess: () => {
          setAsking(false);
          notifications.show({ message: t('taxes.reset.done') });
        },
        onError: failed('reset'),
      },
    );
  };

  return (
    <>
      <Section title={t('taxes.pay.title')} text={t('taxes.pay.text')}>
        {state.taxes.length === 0 ? (
          <Preset
            busy={change.isPending}
            onUse={() => {
              change.mutate(
                { kind: 'preset' },
                {
                  onSuccess: () => notifications.show({ message: t('taxes.preset.done') }),
                  onError: failed('preset'),
                },
              );
            }}
            onOwn={() => {
              open();
            }}
          />
        ) : (
          <>
            <TaxTable
              taxes={state.taxes}
              onOpen={(tax) => {
                open(tax);
              }}
            />
            <UnstyledButton
              className={classes.more}
              aria-haspopup="dialog"
              onClick={() => {
                open();
              }}
            >
              <IconPlus size={16} stroke={1.7} aria-hidden />
              {t('taxes.pay.add')}
            </UnstyledButton>
          </>
        )}
        {editing && (
          <TaxDialog
            key={editing.key}
            tax={editing.tax}
            onClose={() => {
              setEditing(null);
            }}
          />
        )}
      </Section>
      {state.taxes.length > 0 && (
        <>
          <Section title={t('taxes.taxed.title')} text={t('taxes.taxed.text')}>
            <TaxedPills settings={state} onError={failed('taxed')} />
          </Section>
          <Section title={t('taxes.category.title')} text={t('taxes.category.text')}>
            <TaxCategory settings={state} onError={failed('category')} />
          </Section>
          {/* Round 3: back to no taxes in one click, a section of its own (owner, 2026-12-18) */}
          <Section title={t('taxes.reset.title')} text={t('taxes.reset.text')}>
            <Button
              variant="danger-quiet"
              className={classes.start}
              leftSection={<IconRotate2 size={16} stroke={1.7} />}
              onClick={() => {
                setAsking(true);
              }}
            >
              {t('taxes.reset.button')}
            </Button>
          </Section>
          <ResponsiveDialog
            opened={asking}
            onClose={() => {
              setAsking(false);
            }}
            title={t('taxes.reset.question')}
            footer={
              <>
                <Button
                  variant="quiet"
                  onClick={() => {
                    setAsking(false);
                  }}
                >
                  {t('taxes.reset.keep')}
                </Button>
                <Button
                  variant="danger"
                  loading={change.isPending && change.variables.kind === 'reset'}
                  onClick={reset}
                >
                  {t('taxes.reset.confirm')}
                </Button>
              </>
            }
          >
            <p>
              {inJar > 0 ? t('taxes.reset.jar', { amount: uah(inJar) }) : t('taxes.reset.noJar')}
            </p>
          </ResponsiveDialog>
        </>
      )}
    </>
  );
}

/** The Ukrainian preset, offered while there are no taxes. */
function Preset({ busy, onUse, onOwn }: { busy: boolean; onUse: () => void; onOwn: () => void }) {
  const { t } = useTranslation();
  const year = Number(today().slice(0, 4));
  return (
    <div className={classes.preset}>
      <p className={classes.presetTitle}>{t('taxes.preset.title')}</p>
      <p className={classes.presetText}>
        {t('taxes.preset.text', { esv: uah(esvIn(year)), year: String(year) })}
      </p>
      <div className={classes.presetButtons}>
        <Button loading={busy} onClick={onUse}>
          {t('taxes.preset.use')}
        </Button>
        <Button variant="quiet" onClick={onOwn}>
          {t('taxes.preset.own')}
        </Button>
      </div>
    </div>
  );
}

/** The taxes as a small table: name, how much, how often; a row opens the tax. */
function TaxTable({ taxes, onOpen }: { taxes: Tax[]; onOpen: (tax: Tax) => void }) {
  const { t } = useTranslation();
  return (
    <div className={classes.taxTable}>
      <div className={classes.taxTableHead} aria-hidden>
        <span>{t('taxes.pay.tax')}</span>
        <span className={classes.right}>{t('taxes.pay.much')}</span>
        <span className={classes.right}>{t('taxes.pay.paid')}</span>
        <span />
      </div>
      <ul className={classes.taxList}>
        {taxes.map((tax) => {
          const much = tax.kind === 'Percent' ? `${String(tax.value)}%` : uah(tax.value);
          const paid = tax.paid === 'Quarter' ? t('taxes.pay.quarterly') : t('taxes.pay.monthly');
          return (
            <li key={tax.id}>
              <UnstyledButton
                className={classes.taxTableRow}
                aria-haspopup="dialog"
                aria-label={t('taxes.pay.row', { name: tax.name, much, paid })}
                onClick={() => {
                  onOpen(tax);
                }}
              >
                <span className={classes.taxTableName}>{tax.name}</span>{' '}
                <span className={cx(classes.right, classes.num)}>{much}</span>{' '}
                <span className={classes.right}>{paid}</span>
                <IconPencil size={20} stroke={1.7} aria-hidden className={classes.taxTableIcon} />
              </UnstyledButton>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** *What is taxed*: the person's accounts and income categories as pills, each saved the moment it is pressed. */
function TaxedPills({ settings: state, onError }: { settings: TaxSettings; onError: () => void }) {
  const { t } = useTranslation();
  const change = useChangeTaxes();
  const accounts = useQuery(accountsQuery);
  const categories = useQuery(categoriesQuery);
  const income = (categories.data?.groups ?? []).filter(
    (group) => group.kind === 'Income' && !group.isHidden,
  );
  const toggle = (list: 'accounts' | 'categories', id: string) => {
    const now = list === 'accounts' ? state.taxedAccounts : state.taxedCategories;
    const next = now.includes(id) ? now.filter((item) => item !== id) : [...now, id];
    change.mutate(
      {
        kind: 'taxed',
        accounts: list === 'accounts' ? next : state.taxedAccounts,
        categories: list === 'categories' ? next : state.taxedCategories,
      },
      { onError },
    );
  };
  return (
    <>
      <p className={classes.subhead}>{t('taxes.taxed.accounts')}</p>
      <div className={pills.pills}>
        {(accounts.data?.accounts ?? []).map((account) => (
          <UnstyledButton
            key={account.id}
            className={pills.pill}
            aria-pressed={state.taxedAccounts.includes(account.id)}
            onClick={() => {
              toggle('accounts', account.id);
            }}
          >
            {account.name} <span className={classes.currency}>{account.currency}</span>
          </UnstyledButton>
        ))}
      </div>
      <p className={classes.subhead}>{t('taxes.taxed.categories')}</p>
      <div className={pills.pills}>
        {income.flatMap((group) =>
          group.categories
            .filter((category) => !category.isHidden)
            .map((category) => (
              <UnstyledButton
                key={category.id}
                className={pills.pill}
                aria-pressed={state.taxedCategories.includes(category.id)}
                onClick={() => {
                  toggle('categories', category.id);
                }}
              >
                {category.name}
              </UnstyledButton>
            )),
        )}
      </div>
      <p className={classes.hint}>{t('taxes.taxed.salary')}</p>
    </>
  );
}

/** The expense category paying a tax goes in. */
function TaxCategory({ settings: state, onError }: { settings: TaxSettings; onError: () => void }) {
  const { t } = useTranslation();
  const change = useChangeTaxes();
  const categories = useQuery(categoriesQuery);
  const data = (categories.data?.groups ?? [])
    .filter((group) => group.kind === 'Expense' && !group.isHidden)
    .map((group) => ({
      group: group.name,
      items: group.categories
        .filter((category) => !category.isHidden || category.id === state.categoryId)
        .map((category) => ({ value: category.id, label: category.name })),
    }))
    .filter((group) => group.items.length > 0);
  return (
    <Select
      label={t('taxes.category.label')}
      placeholder={t('taxes.category.placeholder')}
      classNames={{ label: budget.amountLabel }}
      maw={480}
      data={data}
      value={state.categoryId}
      allowDeselect={false}
      searchable
      onChange={(value) => {
        if (value) change.mutate({ kind: 'category', categoryId: value }, { onError });
      }}
    />
  );
}
