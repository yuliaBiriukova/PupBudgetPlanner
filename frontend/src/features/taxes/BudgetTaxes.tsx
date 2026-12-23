import { Button, TextInput, UnstyledButton } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconArrowBackUp } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { TFunction } from 'i18next';
import { Trans, useTranslation } from 'react-i18next';
import { cx } from '../../shared/ui/cx';
import { ResponsiveDialog } from '../../shared/ui/ResponsiveDialog';
import { budgetText, monthName, parseBudget } from '../budget/budget';
import budget from '../budget/Budget.module.css';
import made from '../budget/BudgetMade.module.css';
import { monthBudgetQuery, type MemberTax, type MonthTaxData } from '../budget/budgetApi';
import { Bar } from '../budget/parts';
import { uah } from './taxes';
import classes from './Taxes.module.css';
import { TaxChangeError, taxErrorOf, useChangeTaxes } from './taxesApi';

type T = TFunction;

/** "6% of 52 000 ₴ + ЄСВ 1 902 ₴": how the month's taxes are worked out. */
function formulaOf(tax: MonthTaxData, t: T, people?: { id: string; name: string }[]) {
  // The family's row with more than one member paying: each one's part, "Olena 5 022 ₴ + Andriy 3 000 ₴"
  if (people && tax.members && tax.members.length > 1)
    return tax.members
      .map((member) =>
        t('taxes.month.fixed', {
          name: people.find((person) => person.id === member.personId)?.name ?? '',
          amount: uah(member.total),
        }),
      )
      .join(' + ');
  const base = tax.taxedIncome > 0 ? tax.taxedIncome : (tax.expected ?? 0);
  const pieces: string[] = [];
  if (tax.rate > 0)
    pieces.push(
      t(tax.onExpected ? 'taxes.month.rateExpected' : 'taxes.month.rate', {
        rate: String(tax.rate),
        base: uah(base),
      }),
    );
  for (const part of tax.parts.filter((item) => item.kind === 'Fixed'))
    pieces.push(t('taxes.month.fixed', { name: part.name, amount: uah(part.amount) }));
  return pieces.join(' + ');
}

/** Where the row's money goes: into the tax reserve, or what is paid this month. */
function whereOf(tax: MonthTaxData, paid: number, t: T) {
  if (tax.thisMonth === 0) return t('taxes.month.intoReserve');
  if (tax.intoReserve === 0)
    return t('taxes.month.paidMonth', { paid: uah(paid), amount: uah(tax.thisMonth) });
  return t('taxes.month.both', { reserve: uah(tax.intoReserve), month: uah(tax.thisMonth) });
}

/**
 * The tax category's row in its group (F-039, final prototype): what's still to pay or what's set aside, its bar, how
 * the taxes are worked out and where they go. `paid`: what the month paid in the tax category. On the person's own month
 * it opens the month's taxes; on the family's, everyone's (B-035), each member changing only their own.
 */
export function TaxRow({
  month,
  tax,
  paid,
  people,
}: {
  month: string;
  tax: MonthTaxData;
  paid: number;
  /** The family's people, on the family's month: its row names each member's part. */
  people?: { id: string; name: string }[];
}) {
  const { t } = useTranslation();
  // The person's own month of taxes, or everyone's; from everyone's to their own, `mine` is that one
  const [open, setOpen] = useState<'own' | 'family' | null>(null);
  const [mine, setMine] = useState<MonthTaxData | null>(null);
  const close = () => {
    setOpen(null);
  };
  const own = people ? mine : tax;
  const done = tax.intoReserve + Math.min(paid, tax.thisMonth);
  const formula = formulaOf(tax, t, people);
  const how =
    tax.byHand != null
      ? t('taxes.month.byHand', { amount: uah(tax.worked) })
      : tax.taxedIncome === 0 && tax.expected == null && !people
        ? t('taxes.month.noIncome', { formula })
        : formula;
  const content = (
    <>
      <span className={budget.rowTop}>
        <span>{t('taxes.month.row')}</span>
        <span className={budget.amount}>
          <span className={budget.num}>
            {tax.total - done > 0
              ? t('taxes.month.toPay', { amount: uah(tax.total - done) })
              : t('taxes.month.setAside', { amount: uah(tax.total) })}
          </span>
        </span>
      </span>
      <Bar spent={done} budget={tax.total} />
      <span className={budget.rowSub}>
        {how}, {whereOf(tax, paid, t)}
      </span>
    </>
  );
  return (
    <>
      <UnstyledButton
        id="budget-taxes"
        className={budget.row}
        aria-haspopup="dialog"
        data-testid="budget-taxes"
        onClick={() => {
          setOpen(people ? 'family' : 'own');
        }}
      >
        {content}
      </UnstyledButton>
      {open === 'family' && people && (
        <FamilyTaxDialog
          month={month}
          tax={tax}
          people={people}
          onClose={close}
          onMine={(myTax) => {
            setMine(myTax);
            setOpen('own');
          }}
        />
      )}
      {open === 'own' && own && <TaxMonthDialog month={month} tax={own} onClose={close} />}
    </>
  );
}

/**
 * The family's month of taxes (B-035, canvas `b035-budget-taxes`, round 2): each member's sum and every tax in it, then
 * the sum of all. Only to look at: *Change my taxes*, for someone with taxes in a planned month of their own, opens them.
 */
function FamilyTaxDialog({
  month,
  tax,
  people,
  onClose,
  onMine,
}: {
  month: string;
  tax: MonthTaxData;
  people: { id: string; name: string }[];
  onClose: () => void;
  onMine: (tax: MonthTaxData) => void;
}) {
  const { t } = useTranslation();
  // Their taxes are saved with their own month's plan, so there is nothing to change before it's planned
  const own = useQuery(monthBudgetQuery(month));
  const myTax = own.data?.planned ? own.data.tax : null;
  const members = tax.members ?? [];
  const partName = (member: MemberTax, part: MemberTax['parts'][number]) =>
    part.kind === 'Percent'
      ? t(member.onExpected ? 'taxes.month.partPercentExpected' : 'taxes.month.partPercent', {
          name: part.name,
          value: String(part.value),
          base: uah(member.income),
        })
      : t('taxes.month.partFixed', { name: part.name });
  return (
    <ResponsiveDialog
      opened
      onClose={onClose}
      title={t('taxes.month.title', { month: monthName(month) })}
      footer={
        myTax && (
          <div className={budget.dialogButtons}>
            <Button
              variant="quiet"
              className={budget.push}
              // Right after a save: its new numbers are still on the way
              disabled={own.isFetching}
              onClick={() => {
                onMine(myTax);
              }}
            >
              {t('taxes.month.changeMine')}
            </Button>
          </div>
        )
      }
    >
      <div className={classes.stack}>
        {members.map((member) => (
          <div key={member.personId} data-testid="member-taxes">
            <dl className={made.sum}>
              <div className={classes.memberTotal}>
                <dt>{people.find((person) => person.id === member.personId)?.name ?? ''}</dt>
                <dd>{uah(member.total)}</dd>
              </div>
              {member.parts.map((part, index) => (
                <div key={index}>
                  <dt>{partName(member, part)}</dt>
                  <dd>{uah(part.amount)}</dd>
                </div>
              ))}
            </dl>
            {member.byHand && (
              <p className={classes.hint}>
                {t('taxes.month.changed', {
                  amount: uah(member.parts.reduce((sum, part) => sum + part.amount, 0)),
                })}
              </p>
            )}
          </div>
        ))}
        {members.length > 1 && (
          <dl className={made.sum}>
            <div className={cx(made.total, classes.together)}>
              <dt>{t('taxes.month.together')}</dt>
              <dd>{uah(tax.total)}</dd>
            </div>
          </dl>
        )}
        <p className={classes.hint}>{t('taxes.month.eachOwn')}</p>
      </div>
    </ResponsiveDialog>
  );
}

/**
 * The month's taxes: how they're worked out, the optional expected taxed income (before any comes in) and the amount,
 * which can be typed by hand; then *Back to the worked-out amount*.
 */
function TaxMonthDialog({
  month,
  tax,
  onClose,
}: {
  month: string;
  tax: MonthTaxData;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const change = useChangeTaxes();
  const [expected, setExpected] = useState(budgetText(tax.expected));
  // The amount typed by hand; empty: the worked-out one
  const [hand, setHand] = useState(tax.byHand == null ? '' : budgetText(tax.byHand));
  const name = monthName(month);
  // What the typed expected income works out to, before it is saved
  const typedExpected = parseBudget(expected);
  const base = tax.taxedIncome > 0 ? tax.taxedIncome : (typedExpected ?? 0);
  const partOf = (part: MonthTaxData['parts'][number]) =>
    part.kind === 'Percent' ? Math.round((base * part.value) / 100) : part.amount;
  const worked = tax.parts.reduce((sum, part) => sum + partOf(part), 0);
  const typed = parseBudget(hand);
  const byHand = typed != null && typed !== worked;
  const save = () => {
    change.mutate(
      {
        kind: 'month',
        month,
        expected: tax.taxedIncome > 0 ? tax.expected : typedExpected,
        byHand: byHand ? typed : null,
      },
      {
        onSuccess: onClose,
        onError: (error) => {
          notifications.show({
            color: 'red',
            message:
              error instanceof TaxChangeError && error.status === 404
                ? t('taxes.month.notPlanned')
                : t(taxErrorOf('month')),
          });
        },
      },
    );
  };
  return (
    <ResponsiveDialog
      opened
      onClose={onClose}
      title={t('taxes.month.title', { month: name })}
      footer={
        <div className={budget.dialogButtons}>
          <Button variant="quiet" onClick={onClose} className={budget.push}>
            {t('taxes.month.cancel')}
          </Button>
          <Button loading={change.isPending} onClick={save}>
            {t('taxes.month.save')}
          </Button>
        </div>
      }
    >
      <div className={classes.stack}>
        <dl className={made.sum}>
          {tax.parts.map((part) => (
            <div key={part.name}>
              <dt>
                {part.kind === 'Percent'
                  ? t('taxes.month.partPercent', {
                      name: part.name,
                      value: String(part.value),
                      base: uah(base),
                    })
                  : t('taxes.month.partFixed', { name: part.name })}
              </dt>
              <dd>{uah(partOf(part))}</dd>
            </div>
          ))}
          <div className={made.total}>
            <dt>{t('taxes.month.worked')}</dt>
            <dd>{uah(worked)}</dd>
          </div>
        </dl>
        {tax.taxedIncome > 0 ? (
          <p className={classes.hint}>
            <Trans
              i18nKey="taxes.month.taxedIncome"
              values={{ month: name, amount: uah(tax.taxedIncome) }}
              components={{ strong: <strong /> }}
            />
          </p>
        ) : (
          <TextInput
            label={t('taxes.month.expected')}
            description={t('taxes.month.expectedHint', { month: name })}
            inputWrapperOrder={['label', 'input', 'description']}
            classNames={{ label: budget.amountLabel }}
            className={budget.amountInput}
            value={expected}
            placeholder={t('taxes.month.none')}
            inputMode="numeric"
            rightSection="₴"
            onChange={(event) => {
              setExpected(budgetText(parseBudget(event.currentTarget.value)));
            }}
          />
        )}
        <TextInput
          label={t('taxes.month.title', { month: name })}
          description={byHand ? t('taxes.month.changed', { amount: uah(worked) }) : undefined}
          inputWrapperOrder={['label', 'input', 'description']}
          classNames={{ label: budget.amountLabel }}
          className={budget.amountInput}
          value={hand === '' ? budgetText(worked) : hand}
          inputMode="numeric"
          rightSection="₴"
          data-autofocus
          onChange={(event) => {
            setHand(budgetText(parseBudget(event.currentTarget.value)));
          }}
        />
        {byHand && (
          <UnstyledButton
            className={classes.more}
            onClick={() => {
              setHand('');
            }}
          >
            <IconArrowBackUp size={16} stroke={1.7} aria-hidden />
            {t('taxes.month.back', { amount: uah(worked) })}
          </UnstyledButton>
        )}
      </div>
    </ResponsiveDialog>
  );
}
