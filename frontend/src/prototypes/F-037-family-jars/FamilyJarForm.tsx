import { Button, SegmentedControl, Textarea, TextInput, UnstyledButton } from '@mantine/core';
import { MonthPickerInput } from '@mantine/dates';
import { notifications } from '@mantine/notifications';
import { IconCalendar } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { yourCurrencies } from '../../features/accounts/accountGroups';
import { accountsQuery } from '../../features/accounts/accountsApi';
import {
  JAR_COLORS,
  JAR_ICON_NAMES,
  JAR_ICONS,
  jarStyle,
  thisMonth,
} from '../../features/jars/jars';
import type { Jar, JarColor, JarIconName } from '../../features/jars/jarsApi';
import classes from '../../features/jars/Jars.module.css';
import { currencySign, formatMoney, parseAmount } from '../../shared/format/money';
import { CurrencyPicker } from '../../shared/ui/CurrencyPicker';
import { cx } from '../../shared/ui/cx';
import pills from '../../shared/ui/Pills.module.css';
import { ResponsiveDialog } from '../../shared/ui/ResponsiveDialog';
import { ANDRIY, partsOf, type FamilyJarInfo } from './familyJarsData';
import f from './FamilyJars.module.css';

/**
 * F-034's New jar / Edit form (a copy) with whose the jar is: a new jar is Mine or The family's; a jar of yours has
 * Share with family at its end (Q-018 point 2), a family jar says who saves in it and goes back to yours only while
 * nobody else has money in it.
 */
export function FamilyJarForm({
  jar,
  info,
  onClose,
  onCloseJar,
}: {
  jar?: Jar;
  /** The jar's family part, when it is the family's. */
  info?: FamilyJarInfo;
  onClose: () => void;
  onCloseJar?: (jar: Jar) => void;
}) {
  const { t } = useTranslation();
  const accounts = useQuery(accountsQuery);
  const [whose, setWhose] = useState<'mine' | 'family'>(info ? 'family' : 'mine');
  const [name, setName] = useState(jar?.name ?? '');
  const [icon, setIcon] = useState<JarIconName>(jar?.icon ?? 'Plane');
  const [color, setColor] = useState<JarColor>(jar?.color ?? 'Blue');
  const [currency, setCurrency] = useState(jar?.currency ?? 'UAH');
  const [goal, setGoal] = useState(jar?.goal == null ? '' : String(jar.goal));
  const [by, setBy] = useState<string | null>(jar?.by ? `${jar.by}-01` : null);
  const [note, setNote] = useState(jar?.note ?? '');
  const [tried, setTried] = useState(false);
  const iconsId = useId();
  const colorsId = useId();
  const hasMoney = jar !== undefined && (jar.saved !== 0 || jar.history.length > 0);
  const goalAmount = parseAmount(goal);
  const goalProblem = goal.trim() !== '' && (goalAmount === null || goalAmount <= 0);
  const sharing = jar !== undefined && !info && whose === 'family';
  const othersPart = info ? partsOf(info).andriy : 0;

  const submit = () => {
    setTried(true);
    if (!name.trim() || goalProblem) return;
    notifications.show({
      message: sharing
        ? `${name.trim()} is the family’s now: ${ANDRIY} sees it`
        : jar
          ? t('jars.form.saved')
          : whose === 'family'
            ? `${name.trim()} added for the family`
            : t('jars.form.added', { name: name.trim() }),
    });
    onClose();
  };

  return (
    <ResponsiveDialog
      opened
      onClose={onClose}
      title={jar ? t('jars.form.editTitle', { name: jar.name }) : t('jars.form.newTitle')}
      footer={
        <div className={classes.footer}>
          <Button variant="quiet" onClick={onClose}>
            {t('jars.cancel')}
          </Button>
          <Button onClick={submit}>
            {sharing ? 'Save and share' : jar ? t('jars.form.save') : t('jars.form.add')}
          </Button>
        </div>
      }
    >
      <div className={classes.form}>
        {!jar && (
          <div>
            <SegmentedControl
              aria-label="Whose jar"
              fullWidth
              value={whose}
              onChange={(value) => {
                setWhose(value === 'family' ? 'family' : 'mine');
              }}
              data={[
                { value: 'mine', label: 'Mine' },
                { value: 'family', label: 'The family’s' },
              ]}
            />
            <p className={classes.hint} style={{ marginTop: 8 }}>
              {whose === 'family'
                ? `${ANDRIY} sees it too and puts money in from his own accounts.`
                : 'Only you see it and put money in.'}
            </p>
          </div>
        )}
        <TextInput
          label={t('jars.form.name')}
          placeholder={t('jars.form.namePlaceholder')}
          value={name}
          maxLength={40}
          onChange={(event) => {
            setName(event.currentTarget.value);
          }}
          error={tried && !name.trim() ? t('jars.form.nameMissing') : undefined}
          data-autofocus
        />
        <div>
          <p id={iconsId} className={classes.fieldLabel}>
            {t('jars.form.icon')}
          </p>
          <div className={pills.pills} role="radiogroup" aria-labelledby={iconsId}>
            {JAR_ICON_NAMES.map((key) => {
              const Glyph = JAR_ICONS[key];
              return (
                <UnstyledButton
                  key={key}
                  role="radio"
                  aria-checked={icon === key}
                  aria-label={t(`jars.icons.${key}`)}
                  className={cx(pills.pill, classes.iconPill)}
                  onClick={() => {
                    setIcon(key);
                  }}
                >
                  <Glyph size={20} stroke={1.7} />
                </UnstyledButton>
              );
            })}
          </div>
        </div>
        <div>
          <p id={colorsId} className={classes.fieldLabel}>
            {t('jars.form.colour')}
          </p>
          <div className={pills.pills} role="radiogroup" aria-labelledby={colorsId}>
            {JAR_COLORS.map((value) => (
              <UnstyledButton
                key={value}
                role="radio"
                aria-checked={color === value}
                aria-label={t(`jars.colours.${value}`)}
                title={t(`jars.colours.${value}`)}
                className={cx(pills.pill, classes.iconPill)}
                style={jarStyle(value)}
                onClick={() => {
                  setColor(value);
                }}
              >
                <span className={classes.swatch} />
              </UnstyledButton>
            ))}
          </div>
        </div>
        <CurrencyPicker
          label={t('jars.form.currency')}
          sheetTitle={t('jars.form.currency')}
          value={currency}
          onChange={setCurrency}
          currencies={accounts.data?.currencies ?? [currency]}
          yours={accounts.data ? yourCurrencies(accounts.data) : []}
          hint={hasMoney ? t('jars.form.currencyFixed') : undefined}
          disabled={hasMoney}
        />
        <div className={classes.twoFields}>
          <TextInput
            label={t('jars.form.goal')}
            value={goal}
            onChange={(event) => {
              setGoal(event.currentTarget.value);
            }}
            inputMode="decimal"
            rightSection={currencySign(currency)}
            error={tried && goalProblem ? t('jars.form.goalWrong') : undefined}
          />
          <MonthPickerInput
            label={t('jars.form.by')}
            placeholder={t('jars.form.byPlaceholder')}
            value={by}
            valueFormat="MMM YYYY"
            minDate={`${thisMonth()}-01`}
            clearable
            onChange={setBy}
            rightSection={by ? undefined : <IconCalendar size={20} stroke={1.7} aria-hidden />}
            rightSectionPointerEvents={by ? undefined : 'none'}
          />
        </div>
        <Textarea
          label={t('jars.form.note')}
          classNames={{ input: classes.noteInput }}
          autosize
          minRows={1}
          maxLength={200}
          value={note}
          onChange={(event) => {
            setNote(event.currentTarget.value);
          }}
        />
        {jar && (
          <div className={f.whose}>
            {info ? (
              <div className={f.whoseRow}>
                <div>
                  <p className={classes.subhead}>You and {ANDRIY} save in it</p>
                  <p className={classes.hint}>
                    It can be only yours again while nobody else has money in it. {ANDRIY} has{' '}
                    {formatMoney(othersPart, jar.currency)} in it.
                  </p>
                </div>
                <Button variant="quiet" disabled>
                  Make it mine
                </Button>
              </div>
            ) : (
              <div className={f.whoseRow}>
                <div>
                  <p className={classes.subhead}>
                    {sharing ? `${ANDRIY} will save in it too` : 'Only you save in it'}
                  </p>
                  <p className={classes.hint}>
                    {sharing
                      ? `He sees its ${formatMoney(jar.saved, jar.currency)} and history, and puts money in from his own accounts. Yours stays on your accounts.`
                      : `Share it, and ${ANDRIY} sees it and puts money in from his own accounts.`}
                  </p>
                </div>
                <Button
                  variant="quiet"
                  onClick={() => {
                    setWhose(sharing ? 'mine' : 'family');
                  }}
                >
                  {sharing ? 'Keep it mine' : 'Share with family'}
                </Button>
              </div>
            )}
            <div className={classes.formEnd}>
              <div>
                <p className={classes.subhead}>{t('jars.form.closeTitle')}</p>
                <p className={classes.hint}>
                  {t('jars.form.closeText')}
                  {info
                    ? ` Each one’s money becomes free on their own accounts.`
                    : jar.saved > 0 && ` ${t('jars.form.closeFree')}`}
                </p>
              </div>
              <Button
                variant="danger-quiet"
                onClick={() => {
                  onCloseJar?.(jar);
                }}
              >
                {t('jars.window.close')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </ResponsiveDialog>
  );
}
