import { Button, NativeSelect, TextInput } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldMistake } from '../../shared/ui/FieldMistake';
import { ResponsiveDialog } from '../../shared/ui/ResponsiveDialog';
import { shiftMonth } from '../budget/budget';
import budget from '../budget/Budget.module.css';
import { Choice } from '../settings/SettingsPage';
import { today } from '../transactions/days';
import { dayName, dueDateOf, esvIn, parseTaxValue, periodEnd, taxValueText, uah } from './taxes';
import classes from './Taxes.module.css';
import {
  taxErrorOf,
  useChangeTaxes,
  type Tax,
  type TaxDue,
  type TaxKind,
  type TaxPaid,
} from './taxesApi';

/**
 * A tax, new or to change (F-039): its name, a percentage of taxed income or a fixed sum a month, how it's paid, and,
 * from round 4, when it's due. ЄСВ from the preset says the app keeps it at the year's sum.
 */
export function TaxDialog({ tax, onClose }: { tax?: Tax; onClose: () => void }) {
  const { t } = useTranslation();
  const change = useChangeTaxes();
  const kindId = useId();
  const paidId = useId();
  const [name, setName] = useState(tax?.name ?? '');
  const [kind, setKind] = useState<TaxKind>(tax?.kind ?? 'Percent');
  const [value, setValue] = useState(tax ? taxValueText(tax.value, tax.kind) : '');
  const [paid, setPaid] = useState<TaxPaid>(tax?.paid ?? 'Quarter');
  const [due, setDue] = useState<TaxDue | null>(tax?.due ?? null);
  const [tried, setTried] = useState(false);
  const number = parseTaxValue(value, kind);
  const yearly = tax?.yearly === true && kind === 'Fixed';
  const year = Number(today().slice(0, 4));

  const failed = (kind: 'add' | 'update' | 'delete') => () => {
    notifications.show({ color: 'red', message: t(taxErrorOf(kind)) });
  };
  const save = () => {
    setTried(true);
    if (!name.trim() || number == null) return;
    const next = {
      name: name.trim(),
      kind,
      value: number,
      paid,
      due: due && paid === 'Month' ? { ...due, monthsAfter: 1 } : due,
      // A sum typed other than the year's is the person's own from then on
      yearly: yearly && number === tax.value,
    };
    change.mutate(tax ? { kind: 'update', id: tax.id, tax: next } : { kind: 'add', tax: next }, {
      onSuccess: () => {
        notifications.show({
          message: t(tax ? 'taxes.dialog.saved' : 'taxes.dialog.added', { name: next.name }),
        });
        onClose();
      },
      onError: failed(tax ? 'update' : 'add'),
    });
  };
  const remove = (gone: Tax) => {
    change.mutate(
      { kind: 'delete', id: gone.id },
      {
        onSuccess: () => {
          notifications.show({ message: t('taxes.dialog.deleted', { name: gone.name }) });
          onClose();
        },
        onError: failed('delete'),
      },
    );
  };

  return (
    <ResponsiveDialog
      opened
      onClose={onClose}
      title={tax ? tax.name : t('taxes.dialog.newTitle')}
      footer={
        <div className={budget.dialogButtons}>
          {tax && (
            <Button
              variant="danger-quiet"
              disabled={change.isPending}
              onClick={() => {
                remove(tax);
              }}
            >
              {t('taxes.dialog.delete')}
            </Button>
          )}
          <Button variant="quiet" onClick={onClose} className={budget.push}>
            {t('taxes.dialog.cancel')}
          </Button>
          <Button loading={change.isPending} onClick={save}>
            {t('taxes.dialog.save')}
          </Button>
        </div>
      }
    >
      <div className={classes.stack}>
        <TextInput
          label={t('taxes.dialog.name')}
          classNames={{ label: budget.amountLabel }}
          value={name}
          maxLength={60}
          error={
            tried && !name.trim() ? (
              <FieldMistake>{t('taxes.dialog.nameError')}</FieldMistake>
            ) : undefined
          }
          data-autofocus
          onChange={(event) => {
            setName(event.currentTarget.value);
          }}
        />
        <div>
          <p className={classes.fieldLabel} id={kindId}>
            {t('taxes.dialog.kind')}
          </p>
          <Choice
            name="tax-kind"
            labelledBy={kindId}
            value={kind}
            options={[
              { value: 'Percent', label: t('taxes.dialog.percent') },
              { value: 'Fixed', label: t('taxes.dialog.fixed') },
            ]}
            onChange={(next) => {
              setKind(next as TaxKind);
            }}
          />
        </div>
        <TextInput
          label={kind === 'Percent' ? t('taxes.dialog.percentLabel') : t('taxes.dialog.fixedLabel')}
          classNames={{ label: budget.amountLabel }}
          className={budget.amountInput}
          value={value}
          inputMode="decimal"
          rightSection={kind === 'Percent' ? '%' : '₴'}
          description={
            yearly
              ? t('taxes.dialog.esv', {
                  now: uah(esvIn(year)),
                  year: String(year),
                  next: uah(esvIn(year + 1)),
                  nextYear: String(year + 1),
                })
              : kind === 'Fixed'
                ? t('taxes.dialog.fixedHint')
                : undefined
          }
          inputWrapperOrder={['label', 'input', 'description', 'error']}
          error={
            tried && number == null ? (
              <FieldMistake>{t('taxes.dialog.amountError')}</FieldMistake>
            ) : undefined
          }
          onChange={(event) => {
            setValue(event.currentTarget.value.replace(/[^\d.,]/g, ''));
          }}
        />
        <div>
          <p className={classes.fieldLabel} id={paidId}>
            {t('taxes.dialog.paid')}
          </p>
          <Choice
            name="tax-paid"
            labelledBy={paidId}
            value={paid}
            options={[
              { value: 'Quarter', label: t('taxes.dialog.quarter') },
              { value: 'Month', label: t('taxes.dialog.month') },
            ]}
            onChange={(next) => {
              setPaid(next as TaxPaid);
            }}
          />
          <p className={classes.hint}>
            {paid === 'Quarter' ? t('taxes.dialog.quarterHint') : t('taxes.dialog.monthHint')}
            {tax && tax.paid !== paid && ` ${t('taxes.dialog.fromNext')}`}
          </p>
        </div>
        <DueField paid={paid} due={due} onChange={setDue} />
      </div>
    </ResponsiveDialog>
  );
}

/**
 * When the tax is due (round 4, optional): a day of a month after the quarter (or the month) ends. The line under it
 * shows the next two due dates, so the rule reads as dates.
 */
function DueField({
  paid,
  due,
  onChange,
}: {
  paid: TaxPaid;
  due: TaxDue | null;
  onChange: (due: TaxDue | null) => void;
}) {
  const { t } = useTranslation();
  const labelId = useId();
  const monthsAfter = paid === 'Quarter' ? (due?.monthsAfter ?? 1) : 1;
  const end = periodEnd(paid, today());
  const rule = due ? { day: due.day, monthsAfter } : null;
  const next = rule ? dueDateOf(rule, end) : null;
  const following = rule ? dueDateOf(rule, shiftMonth(end, paid === 'Quarter' ? 3 : 1)) : null;
  const repeats =
    next && following
      ? t(paid === 'Quarter' ? 'taxes.due.everyQuarter' : 'taxes.due.everyMonth', {
          first: dayName(next),
          second: dayName(following),
        })
      : t(paid === 'Quarter' ? 'taxes.due.noneQuarter' : 'taxes.due.noneMonth');
  const afterOptions =
    paid === 'Quarter'
      ? [
          { value: '1', label: t('taxes.due.after1') },
          { value: '2', label: t('taxes.due.after2') },
          { value: '3', label: t('taxes.due.after3') },
        ]
      : [{ value: '1', label: t('taxes.due.after1') }];
  return (
    <div role="group" aria-labelledby={labelId}>
      <p className={classes.fieldLabel} id={labelId}>
        {paid === 'Quarter' ? t('taxes.due.quarterLabel') : t('taxes.due.monthLabel')}
      </p>
      <div className={classes.dueRow}>
        <TextInput
          aria-label={t('taxes.due.day')}
          className={classes.dueDay}
          placeholder={t('taxes.due.day')}
          inputMode="numeric"
          value={due ? String(due.day) : ''}
          onChange={(event) => {
            const day = Number(event.currentTarget.value.replace(/\D/g, '').slice(0, 2));
            onChange(day >= 1 && day <= 31 ? { day, monthsAfter } : null);
          }}
        />
        {/* The phone's own picker: a list in a sheet that keeps the field in sight would move under the finger */}
        <NativeSelect
          aria-label={t('taxes.due.which')}
          className={classes.dueMonth}
          data={afterOptions}
          value={String(monthsAfter)}
          disabled={!due}
          onChange={(event) => {
            if (due) onChange({ ...due, monthsAfter: Number(event.currentTarget.value) });
          }}
        />
      </div>
      <p className={classes.hint}>{repeats}</p>
    </div>
  );
}
