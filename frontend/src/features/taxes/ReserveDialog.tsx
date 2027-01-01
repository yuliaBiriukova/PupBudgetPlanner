import { Button } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconMinus, IconReceipt2, IconReceiptTax } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { cx } from '../../shared/ui/cx';
import { ResponsiveDialog } from '../../shared/ui/ResponsiveDialog';
import { monthName } from '../budget/budget';
import jars from '../jars/Jars.module.css';
import type { Jar } from '../jars/jarsApi';
import { today } from '../transactions/days';
import { useTransactionForm } from '../transactions/transactionForm';
import { listOf } from '../family/privacy';
import { dayName, quarterName, uah } from './taxes';
import classes from './Taxes.module.css';
import { taxErrorOf, taxesQuery, useChangeTaxes, type Quarter } from './taxesApi';

/**
 * The Taxes jar's window (F-039, final prototype): the tax reserve, filled only by the app with each month's quarterly
 * taxes. What it holds by quarter, month by month, the payments from it and when the quarter is due; a quarter stays
 * open until its last due date, so it can be paid in several expenses, and what it didn't use becomes free money when it
 * closes. *Pay taxes* opens the transaction form filled in; money can be taken out by hand.
 */
export function ReserveDialog({
  jar,
  onClose,
  onTakeOut,
}: {
  jar: Jar;
  onClose: () => void;
  onTakeOut: (jar: Jar) => void;
}) {
  const { t } = useTranslation();
  const settings = useQuery(taxesQuery);
  const form = useTransactionForm();
  const quarters = settings.data?.quarters ?? [];
  const open = [...quarters]
    .reverse()
    .find((quarter) => quarter.closedOn == null && quarter.left > 0);
  return (
    <ResponsiveDialog
      opened
      onClose={onClose}
      title={jar.name}
      heading={
        <span className={jars.dialogHeading}>
          <IconReceiptTax size={20} stroke={1.7} aria-hidden />
          <span className={jars.dialogName}>{jar.name}</span>
        </span>
      }
      footer={
        <div className={jars.footer}>
          <Button
            variant="quiet"
            leftSection={<IconMinus size={20} stroke={1.7} />}
            // With no account for its money (B-050) there is nowhere to take it out to
            disabled={jar.places.length === 0}
            onClick={() => {
              onTakeOut(jar);
            }}
          >
            {t('taxes.jar.takeOut')}
          </Button>
          {open && settings.data?.categoryId && (
            <Button
              leftSection={<IconReceipt2 size={20} stroke={1.7} />}
              onClick={() => {
                onClose();
                form.add({
                  type: 'Expense',
                  date: today(),
                  categoryId: settings.data.categoryId ?? undefined,
                  amount: open.left,
                  note: t('taxes.jar.payNote', { quarter: quarterName(open.quarter) }),
                });
              }}
            >
              {t('taxes.jar.pay')}
            </Button>
          )}
        </div>
      }
    >
      <div className={jars.dialogBody}>
        <div>
          <p className={jars.label}>{t('taxes.jar.label')}</p>
          <p className={cx(jars.hero, jars.num)}>{uah(jar.saved)}</p>
          <p className={jars.pace}>{t('taxes.jar.filled')}</p>
        </div>
        {quarters.map((quarter) => (
          <QuarterPart key={quarter.quarter} quarter={quarter} />
        ))}
        {jar.places.length > 0 && (
          <section>
            <h3 className={jars.subhead}>{t('taxes.jar.where')}</h3>
            <ul className={jars.rows}>
              {jar.places.map((place) => (
                <li key={place.accountId} className={jars.row}>
                  <span className={jars.rowMain}>{place.accountName}</span>
                  <span className={jars.num}>{uah(place.amount)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </ResponsiveDialog>
  );
}

/**
 * A quarter: its months' taxes and the payments from it so far, what's left and when it's due; it stays open until its
 * last due date (owner, 2026-12-15), and *Close the quarter* lets go of what's left sooner. Closed: what it didn't use.
 */
function QuarterPart({ quarter }: { quarter: Quarter }) {
  const { t, i18n } = useTranslation();
  const change = useChangeTaxes();
  const name = quarterName(quarter.quarter);
  const last = quarter.due.at(-1)?.date;
  const close = () => {
    change.mutate(
      { kind: 'closeQuarter', quarter: quarter.quarter },
      {
        onSuccess: () => {
          notifications.show({
            message: t('taxes.jar.closed', {
              quarter: name,
              amount: uah(quarter.left),
              month: monthName(today().slice(0, 7)),
            }),
          });
        },
        onError: () => {
          notifications.show({ color: 'red', message: t(taxErrorOf('closeQuarter')) });
        },
      },
    );
  };
  return (
    <section className={classes.quarter} aria-label={name}>
      <h3 className={cx(jars.subhead, classes.quarterHead)}>
        <span>{name}</span>
        <span className={classes.num}>
          {quarter.closedOn
            ? t('taxes.jar.paidTotal', { amount: uah(quarter.paid) })
            : uah(quarter.setAside)}
        </span>
      </h3>
      {quarter.closedOn ? (
        <p className={classes.due}>
          {quarter.released > 0
            ? t('taxes.jar.closedReleased', { amount: uah(quarter.released) })
            : t('taxes.jar.closedFull')}
        </p>
      ) : (
        <>
          <ul className={jars.rows}>
            {quarter.months.map((item) => (
              <li key={item.month} className={jars.row}>
                <span className={jars.rowMain}>{monthName(item.month)}</span>
                <span className={jars.num}>{uah(item.amount)}</span>
              </li>
            ))}
            {quarter.payments.map((payment) => (
              <li key={payment.transactionId} className={jars.row}>
                <span className={jars.rowMain}>
                  {t(payment.takenOut ? 'taxes.jar.takenOutOn' : 'taxes.jar.paidOn', {
                    day: dayName(payment.date),
                  })}
                </span>
                <span className={jars.num}>−{uah(payment.fromReserve)}</span>
              </li>
            ))}
          </ul>
          <p className={classes.due}>
            {quarter.payments.length > 0 &&
              `${t('taxes.jar.progress', {
                paid: uah(quarter.paid),
                amount: uah(quarter.setAside),
                left: uah(quarter.left),
              })} `}
            {last
              ? t('taxes.jar.due', {
                  due: quarter.due
                    .map((due) =>
                      t('taxes.jar.dueLine', {
                        names: listOf(due.taxes, i18n.language),
                        day: dayName(due.date),
                      }),
                    )
                    .join(', '),
                  day: dayName(last),
                  month: monthName(last.slice(0, 7)),
                })
              : t('taxes.jar.noDue')}
          </p>
          {(quarter.payments.length > 0 || !last) && (
            <Button
              variant="quiet"
              className={classes.start}
              loading={change.isPending}
              onClick={close}
            >
              {t('taxes.jar.close')}
            </Button>
          )}
        </>
      )}
    </section>
  );
}
