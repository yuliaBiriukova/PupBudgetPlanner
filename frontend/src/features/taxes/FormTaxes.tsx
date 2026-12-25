import { Tooltip, UnstyledButton, VisuallyHidden } from '@mantine/core';
import { useId } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import pills from '../../shared/ui/Pills.module.css';
import { formatMoney } from '../../shared/format/money';
import { monthName } from '../budget/budget';
import made from '../budget/BudgetMade.module.css';
import { Choice } from '../settings/SettingsPage';
import { dayName, quarterName, uah } from './taxes';
import { useTaxSettings } from './taxSettings';
import classes from './Taxes.module.css';
import type { Quarter, TaxSettings } from './taxesApi';

/**
 * Under an income's amount, when it comes into a taxed account or in a taxed category (F-039): the tax it brings. Only
 * the percentages: ЄСВ is a fixed sum a month, whatever comes in. In the income's own currency, not in hryvnias as the
 * month's taxes are (B-037).
 */
export function TaxHint({
  amount,
  currency,
  accountId,
  categoryId,
}: {
  amount: number;
  /** The account's currency, which the amount is in. */
  currency: string;
  accountId: string;
  categoryId: string | null;
}) {
  const { t } = useTranslation();
  const settings = useTaxSettings();
  if (!settings || amount <= 0) return null;
  const taxed =
    settings.taxedAccounts.includes(accountId) ||
    (categoryId != null && settings.taxedCategories.includes(categoryId));
  const percents = settings.taxes.filter((tax) => tax.kind === 'Percent');
  if (!taxed || percents.length === 0) return null;
  const rate = percents.reduce((sum, tax) => sum + tax.value, 0);
  const parts = percents.map((tax) => ({ tax, amount: Math.round((amount * tax.value) / 100) }));
  const total = parts.reduce((sum, part) => sum + part.amount, 0);
  const money = (value: number) => formatMoney(value, currency);
  const tip = (
    <dl className={made.sum}>
      {parts.map((part) => (
        <div key={part.tax.id}>
          <dt>
            {part.tax.name} {String(part.tax.value)}%
          </dt>
          <dd>{money(part.amount)}</dd>
        </div>
      ))}
      <div className={made.total}>
        <dt>{t('taxes.form.onIncome')}</dt>
        <dd>{money(total)}</dd>
      </div>
    </dl>
  );
  return (
    <p className={classes.hint} data-testid="tax-hint">
      {t('taxes.form.hint', { rate: String(rate) })}{' '}
      <Tooltip
        label={tip}
        position="bottom-start"
        withArrow
        events={{ hover: true, focus: true, touch: true }}
        classNames={{ tooltip: made.tip, arrow: made.tipArrow }}
      >
        <strong className={classes.tipFigure} tabIndex={0}>
          <span aria-hidden="true">{money(total)}</span>
          <VisuallyHidden>
            {parts.map((part) => `${part.tax.name} ${money(part.amount)}`).join(', ')}
          </VisuallyHidden>
        </strong>
      </Tooltip>
    </p>
  );
}

/**
 * An expense in the tax category (F-039, final prototype): *Paid from* the tax reserve, from a quarter (the one before
 * its day while it's open, changeable), or the month's budget, as any expense.
 */
export function TaxPay({
  settings,
  amount,
  date,
  fromReserve,
  quarter,
  paymentId,
  onFromReserve,
  onQuarter,
}: {
  settings: TaxSettings;
  /** The payment in hryvnias, as the reserve is (B-038); 0 while empty, null while there is no rate for it. */
  amount: number | null;
  date: string;
  fromReserve: boolean;
  quarter: string;
  /** The saved payment being changed: its money counts as still in its quarter (B-039). None for a new one. */
  paymentId?: string;
  onFromReserve: (on: boolean) => void;
  onQuarter: (quarter: string) => void;
}) {
  const { t } = useTranslation();
  const labelId = useId();
  const money: Quarter | undefined = settings.quarters.find((item) => item.quarter === quarter);
  const closed = money?.closedOn != null;
  // The payment being changed has already taken its part from its quarter: counted as before it was paid. A quarter
  // closed since had that and what it let go of; what's left there now is free money, so nothing "stays" (B-039)
  const saved = money?.payments.find((payment) => payment.transactionId === paymentId);
  const now = closed ? (saved ? money.released : 0) : (money?.left ?? 0);
  const inReserve = now + (saved?.fromReserve ?? 0);
  const month = monthName(date.slice(0, 7));
  const open = settings.quarters
    .filter((item) => item.closedOn == null || item.quarter === quarter)
    .sort((a, b) => a.quarter.localeCompare(b.quarter));
  const lastDue = money?.due.at(-1)?.date;
  // More than what's left takes all of it, the rest counts against the paying month; less leaves the rest for the
  // quarter's other payments until its last due date (owner, 2026-12-15)
  const afterPaying = (paid: number) => {
    if (paid > inReserve) return t('taxes.form.beyond', { amount: uah(paid - inReserve), month });
    if (saved && closed) return '';
    if (paid > 0 && paid === inReserve) return t('taxes.form.usesUp');
    const stays = uah(inReserve - paid);
    return lastDue
      ? t('taxes.form.staysDue', {
          amount: stays,
          day: dayName(lastDue),
          month: monthName(lastDue.slice(0, 7)),
        })
      : t('taxes.form.stays', { amount: stays });
  };
  const after = amount === null ? '' : afterPaying(amount);
  return (
    <div className={classes.pay} data-testid="tax-pay">
      <span className={classes.fieldLabel} id={labelId}>
        {t('taxes.form.paidFrom')}
      </span>
      <Choice
        name="tax-paid-from"
        labelledBy={labelId}
        value={fromReserve ? 'reserve' : 'budget'}
        options={[
          { value: 'reserve', label: t('taxes.form.reserve') },
          { value: 'budget', label: t('taxes.form.budget', { month }) },
        ]}
        onChange={(value) => {
          onFromReserve(value === 'reserve');
        }}
      />
      {fromReserve ? (
        <>
          <p className={classes.payLine}>
            <Trans
              i18nKey="taxes.form.fromQuarter"
              values={{ quarter: quarterName(quarter), amount: uah(inReserve), after }}
              components={{ strong: <strong /> }}
            />
          </p>
          {open.length > 1 && (
            <div
              className={pills.pills}
              role="radiogroup"
              aria-label={t('taxes.form.whichQuarter')}
            >
              {open.map((item) => (
                <UnstyledButton
                  key={item.quarter}
                  role="radio"
                  aria-checked={item.quarter === quarter}
                  className={pills.pill}
                  onClick={() => {
                    onQuarter(item.quarter);
                  }}
                >
                  {quarterName(item.quarter)}
                </UnstyledButton>
              ))}
            </div>
          )}
        </>
      ) : (
        <p className={classes.payLine}>{t('taxes.form.againstBudget', { month })}</p>
      )}
    </div>
  );
}
