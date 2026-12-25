import { SegmentedControl } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatMoney } from '../../shared/format/money';
import { WarningText } from '../budget/parts';
import type { CurrencySum, ImportPreview } from './importsApi';
import { byHandText, shortMonth, skippedText } from './importText';
import classes from './Imports.module.css';

/** The skipped cells named one by one; the rest are counted. */
const SKIPPED_SHOWN = 5;

/**
 * The file's months to compare with it (F-040), a year at a time. What is skipped or already there is said for every
 * year at once, over the switch: Import saves them all, also a year the person hasn't opened.
 */
export function ImportMonths({ preview }: { preview: ImportPreview }) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState(preview.years[0]?.year);
  const year = preview.years.find((one) => one.year === selected);
  if (!year) return null;

  const { skipped } = preview;
  const byHand = preview.years
    .map((one) => ({
      year: one.year,
      months: preview.byHand.filter((month) => month.year === one.year),
    }))
    .filter((one) => one.months.length > 0);
  const more = skipped.length - SKIPPED_SHOWN;

  return (
    <>
      {(skipped.length > 0 || byHand.length > 0) && (
        <div className={classes.warnings}>
          {skipped[0] && skipped.length === 1 && (
            <WarningText>
              {t('imports.skippedCells', { count: 1 })} {skippedText(t, skipped[0])}
            </WarningText>
          )}
          {skipped.length > 1 && (
            <div>
              <WarningText>{t('imports.skippedCells', { count: skipped.length })}</WarningText>
              <ul className={classes.dim}>
                {skipped.slice(0, SKIPPED_SHOWN).map((cell, index) => (
                  <li key={index}>{skippedText(t, cell)}</li>
                ))}
                {more > 0 && <li>{t('imports.skippedMore', { count: more })}</li>}
              </ul>
            </div>
          )}
          {byHand.map((one) => (
            <WarningText key={one.year}>{byHandText(t, one.year, one.months)}</WarningText>
          ))}
        </div>
      )}
      {preview.years.length > 1 && (
        <SegmentedControl
          fullWidth
          aria-label={t('imports.year')}
          value={String(year.year)}
          onChange={(value) => {
            setSelected(Number(value));
          }}
          data={preview.years.map((one) => String(one.year))}
        />
      )}
      <table className={classes.months}>
        <thead>
          <tr>
            <th scope="col">{t('imports.month')}</th>
            <th scope="col">{t('imports.income')}</th>
            <th scope="col">{t('imports.expenses')}</th>
          </tr>
        </thead>
        <tbody>
          {year.months.map((month) => (
            <tr key={month.month}>
              <th scope="row">{shortMonth(year.year, month.month)}</th>
              <td>
                <Amounts kind="Income" sums={month.income} />
              </td>
              <td>
                <Amounts kind="Expense" sums={month.expenses} />
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{year.year}</th>
            <td>
              <Amounts kind="Income" sums={year.income} />
            </td>
            <td>
              <Amounts kind="Expense" sums={year.expenses} />
            </td>
          </tr>
        </tfoot>
      </table>
    </>
  );
}

/** Each currency whole on its own line, with its sign. */
function Amounts({ kind, sums }: { kind: 'Income' | 'Expense'; sums: CurrencySum[] }) {
  return (
    <span className={classes.amounts} data-kind={kind}>
      {sums.length === 0 && <span className={classes.none}>0</span>}
      {sums.map(({ currency, amount }) => (
        <span key={currency}>
          {kind === 'Income' ? '+' : '−'}
          {formatMoney(amount, currency)}
        </span>
      ))}
    </span>
  );
}
