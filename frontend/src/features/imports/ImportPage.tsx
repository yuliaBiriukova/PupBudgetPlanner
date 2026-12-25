import { Button, Skeleton, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconChevronLeft,
  IconDownload,
  IconFileSpreadsheet,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { cx } from '../../shared/ui/cx';
import { IssueText } from '../../shared/ui/IssueText';
import { ResponsiveDialog } from '../../shared/ui/ResponsiveDialog';
import settings from '../settings/Settings.module.css';
import { ErrorBanner, Section } from '../settings/SettingsPage';
import { ImportCategoryField } from './ImportCategoryField';
import { ImportMonths } from './ImportMonths';
import {
  importsQuery,
  useDownloadTemplate,
  usePreviewImport,
  useRemoveImport,
  useSaveImport,
  type ImportItem,
  type ImportPreview,
  type MissingCategory,
} from './importsApi';
import { importedOn, problemText, yearsText } from './importText';
import classes from './Imports.module.css';

const ICON = { size: 20, stroke: 1.7, 'aria-hidden': true } as const;

/**
 * Import a spreadsheet (F-040, "All on one page"): what is imported already, the template and the file; once a file is
 * read, its categories the person doesn't have, its months and Import. Opened from Settings.
 */
export function ImportPage() {
  const { t } = useTranslation();
  const imports = useQuery(importsQuery);
  const preview = usePreviewImport();
  const [file, setFile] = useState<File>();

  const select = (selected: File) => {
    setFile(selected);
    preview.mutate(selected);
  };
  const clear = () => {
    setFile(undefined);
    preview.reset();
  };

  return (
    <>
      <header className={classes.head}>
        <Link to="/settings" className={classes.back}>
          <IconChevronLeft {...ICON} />
          {t('nav.settings')}
        </Link>
        <Title order={1}>{t('imports.title')}</Title>
      </header>
      <div className={settings.page}>
        {imports.isPending && (
          <div
            className={settings.section}
            role="status"
            aria-busy="true"
            aria-label={t('imports.loading')}
          >
            <Skeleton height={18} width={120} radius="sm" />
            <Skeleton height={44} radius="md" maw={480} />
          </div>
        )}
        {imports.isError && (
          <div className={classes.banner}>
            <ErrorBanner
              text={t('imports.errors.load')}
              onRetry={() => {
                void imports.refetch();
              }}
            />
          </div>
        )}
        {imports.data && imports.data.length > 0 && (
          <Section title={t('imports.importedTitle')} text={t('imports.importedText')}>
            {imports.data.map((item) => (
              <Imported
                key={item.id}
                item={item}
                // The file refused for this year can be selected again: its message is out of date
                onRemoved={() => {
                  if (preview.isError) clear();
                }}
              />
            ))}
          </Section>
        )}
        {preview.data ? (
          <Ready file={preview.data.file} preview={preview.data.preview} onDone={clear} />
        ) : (
          <>
            <Template />
            <Section title={t('imports.fileTitle')} text={t('imports.fileText')}>
              <FileDrop reading={preview.isPending} onSelect={select} />
              {file && preview.isError && (
                <IssueText>{problemText(t, preview.error, file.name)}</IssueText>
              )}
            </Section>
          </>
        )}
      </div>
    </>
  );
}

function Template() {
  const { t } = useTranslation();
  const download = useDownloadTemplate();
  return (
    <Section title={t('imports.templateTitle')} text={t('imports.templateText')}>
      <Button
        variant="quiet"
        className={classes.quiet}
        leftSection={<IconDownload {...ICON} />}
        loading={download.isPending}
        onClick={() => {
          download.mutate(undefined, {
            onSuccess: () => {
              notifications.show({ message: t('imports.templateDownloaded') });
            },
          });
        }}
      >
        {t('imports.download')}
      </Button>
      {download.isError && <IssueText>{t('imports.errors.template')}</IssueText>}
    </Section>
  );
}

/** The dashed place for the file, dropped on it or selected with its button. */
function FileDrop({ reading, onSelect }: { reading: boolean; onSelect: (file: File) => void }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      className={classes.drop}
      data-over={over || undefined}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => {
        setOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const dropped = event.dataTransfer.files[0];
        if (dropped && !reading) onSelect(dropped);
      }}
    >
      <input
        ref={input}
        type="file"
        accept=".xlsx"
        hidden
        aria-label={t('imports.fileTitle')}
        onChange={(event) => {
          const selected = event.currentTarget.files?.[0];
          // Empty again, so the same file can be selected after it was fixed
          event.currentTarget.value = '';
          if (selected) onSelect(selected);
        }}
      />
      <Button
        leftSection={<IconFileSpreadsheet {...ICON} />}
        loading={reading}
        onClick={() => input.current?.click()}
      >
        {t('imports.selectFile')}
      </Button>
      <span className={cx(classes.wideOnly, classes.dim)}>{t('imports.orDrop')}</span>
    </div>
  );
}

const keyOf = (missing: MissingCategory) => `${missing.group}\n${missing.category}`;

/** The read file: its categories to match, its months to compare, and Import. */
function Ready({
  file,
  preview,
  onDone,
}: {
  file: File;
  preview: ImportPreview;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const save = useSaveImport();
  // An id, or null for a new category; none until the person selects
  const [choices, setChoices] = useState<Record<string, string | null>>({});
  const [tried, setTried] = useState(false);
  const { missing, matched } = preview;
  const left = missing.filter((one) => choices[keyOf(one)] === undefined);
  const years = yearsText(preview.years.map((one) => one.year));

  const submit = () => {
    setTried(true);
    if (left.length > 0) return;
    save.mutate(
      {
        file,
        choices: missing.map((one) => ({
          group: one.group,
          category: one.category,
          categoryId: choices[keyOf(one)] ?? null,
        })),
      },
      {
        onSuccess: () => {
          notifications.show({ message: t('imports.saved', { years }) });
          onDone();
        },
      },
    );
  };

  const categoriesText =
    missing.length === 0
      ? t('imports.allMatched', { count: matched })
      : matched === 0
        ? t('imports.noneMatched')
        : `${t('imports.matched', { count: matched })} ${t('imports.others', { count: missing.length })}`;

  return (
    <>
      <Section title={t('imports.fileTitle')} text={t('imports.fileText')}>
        <div className={classes.file}>
          <IconFileSpreadsheet {...ICON} />
          <span className={classes.fileName}>{file.name}</span>
          <Button
            variant="quiet"
            className={classes.another}
            disabled={save.isPending}
            onClick={onDone}
          >
            {t('imports.anotherFile')}
          </Button>
        </div>
      </Section>
      <Section title={t('imports.categoriesTitle')} text={categoriesText}>
        {missing.map((one) => (
          <div key={keyOf(one)} className={classes.match}>
            <p>
              {one.category}{' '}
              <span className={classes.dim}>{t('imports.inGroup', { group: one.group })}</span>
            </p>
            <ImportCategoryField
              missing={one}
              value={choices[keyOf(one)]}
              onChange={(value) => {
                setChoices((all) => ({ ...all, [keyOf(one)]: value }));
                save.reset();
              }}
            />
          </div>
        ))}
        {left.length > 1 && (
          <Button
            variant="quiet"
            className={classes.quiet}
            leftSection={<IconPlus {...ICON} />}
            onClick={() => {
              setChoices((all) => ({
                ...all,
                ...Object.fromEntries(left.map((one) => [keyOf(one), null])),
              }));
            }}
          >
            {left.length === missing.length
              ? t('imports.createAll', { count: left.length })
              : t('imports.createOthers', { count: left.length })}
          </Button>
        )}
      </Section>
      <Section title={t('imports.monthsTitle')} text={t('imports.monthsText')}>
        <ImportMonths preview={preview} />
      </Section>
      <div className={classes.end}>
        <p className={cx(classes.text, classes.dim)}>
          {t('imports.entries', { count: preview.entries })}
        </p>
        {tried && left.length > 0 && (
          <IssueText>
            {t('imports.selectFor', { categories: left.map((one) => one.category).join(', ') })}
          </IssueText>
        )}
        {save.isError && <IssueText>{problemText(t, save.error, file.name)}</IssueText>}
        <div className={classes.buttons}>
          <Button loading={save.isPending} onClick={submit}>
            {t('imports.import', { years })}
          </Button>
          <Button variant="quiet" disabled={save.isPending} onClick={onDone}>
            {t('imports.cancel')}
          </Button>
        </div>
      </div>
    </>
  );
}

/** An import the person has, removed as a whole after a question. */
function Imported({ item, onRemoved }: { item: ImportItem; onRemoved: () => void }) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);
  const remove = useRemoveImport(() => {
    setAsking(false);
    onRemoved();
    notifications.show({ message: t('imports.removed') });
  });
  const close = () => {
    setAsking(false);
    remove.reset();
  };
  return (
    <>
      <div className={classes.imported}>
        <span className={settings.rowText}>
          <span className={settings.rowTitle}>{yearsText(item.years)}</span>
          <span className={cx(settings.rowHint, classes.importedName)}>
            {t('imports.importedHint', {
              file: item.fileName,
              count: item.entries,
              when: importedOn(t, item.createdAt),
            })}
          </span>
        </span>
        <Button
          variant="danger-quiet"
          className={classes.quiet}
          leftSection={<IconTrash {...ICON} />}
          aria-label={t('imports.removeYears', { years: yearsText(item.years) })}
          onClick={() => {
            setAsking(true);
          }}
        >
          {t('imports.remove')}
        </Button>
      </div>
      <ResponsiveDialog
        opened={asking}
        onClose={close}
        title={t('imports.removeTitle')}
        footer={
          <div className={classes.buttons} data-end>
            <Button variant="quiet" onClick={close}>
              {t('imports.keep')}
            </Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() => {
                remove.mutate(item.id);
              }}
            >
              {t('imports.remove')}
            </Button>
          </div>
        }
      >
        <p className={classes.text}>{t('imports.removeText', { count: item.entries })}</p>
        {remove.isError && <IssueText>{t('imports.errors.remove')}</IssueText>}
      </ResponsiveDialog>
    </>
  );
}
