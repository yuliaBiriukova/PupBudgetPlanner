import { ActionIcon, UnstyledButton } from '@mantine/core';
import { IconChevronLeft, IconChevronRight, IconChevronUp, IconPencil } from '@tabler/icons-react';
import { forwardRef, useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { cx } from '../../shared/ui/cx';
import { scrollParentOf } from '../../shared/ui/scrollParent';
import tx from '../../features/transactions/TransactionsPage.module.css';
import {
  daysLeft,
  moneyIn,
  monthName,
  shiftMonth,
  thisMonth,
  type MonthLines,
} from '../../features/budget/budget';
import classes from '../../features/budget/Budget.module.css';
import s from './I044.module.css';
import { usePrototype } from './variant';

interface SlipProps {
  month: string;
  /** None while the month loads (`loading`) or when it couldn't be loaded. */
  lines?: MonthLines;
  loading?: boolean;
  ratesMissing: boolean;
  onMonth: (month: string) => void;
  /** Change budget: only on a planned month. */
  onEditTotal?: () => void;
  /** I-044: the month's income so far, in the report currency (a planned month). */
  income?: number;
}

/** ‹ and › around the month: back to 2000, forward to next month (as far as the API goes). */
function MonthStep({
  month,
  step,
  onMonth,
}: {
  month: string;
  step: -1 | 1;
  onMonth: (month: string) => void;
}) {
  const target = shiftMonth(month, step);
  return (
    <ActionIcon
      variant="subtle"
      className={tx.step}
      aria-label={`${monthName(target)} ${target.slice(0, 4)}`}
      disabled={step < 0 ? month <= '2000-01' : month > thisMonth()}
      onClick={() => {
        onMonth(target);
      }}
    >
      {step < 0 ? (
        <IconChevronLeft size={20} stroke={1.7} />
      ) : (
        <IconChevronRight size={20} stroke={1.7} />
      )}
    </ActionIcon>
  );
}

/**
 * The Budget page's header (F-033, owner's reviews of PR #115) in every state of the month: the month on Transactions'
 * dark slip, and the slim bar that slides in at the top once the slip has scrolled away, as Transactions' on the phone,
 * here on every width: ‹ the month and its year ›, what's left and (but on a phone) what's spent, and ˄ back to the top.
 */
export function SlipWithBar(props: SlipProps) {
  const { t } = useTranslation();
  const slip = useRef<HTMLElement>(null);
  const away = useAway(slip);
  const { month, lines, onMonth } = props;
  // Left and spent are in the report currency (I-042, owner 2026-12-11); a total kept in another currency gives
  // what's left in it only when the report currency's figure can't be counted
  const kept = lines?.total.kept;
  const money = lines && moneyIn(lines.currency);
  const inReport = lines?.total.left != null || !kept;
  const leftMoney = lines && moneyIn(inReport ? lines.currency : kept.currency);
  const left = inReport ? lines?.total.left : kept.left;
  const spent = lines?.total.spent;
  return (
    <>
      <div className={cx(tx.miniWrap, classes.slimWrap)} data-on={away || undefined}>
        <div className={cx(tx.mini, classes.slimBar)} inert={!away}>
          <MonthStep month={month} step={-1} onMonth={onMonth} />
          <span className={cx(tx.miniMonth, classes.slimMonth)}>
            <span className={classes.titleLong}>
              {monthName(month)} {month.slice(0, 4)}
            </span>
            <span className={classes.titleShort} aria-hidden>
              {monthName(month, 'short')} {month.slice(0, 4)}
            </span>
          </span>
          <MonthStep month={month} step={1} onMonth={onMonth} />
          {money && leftMoney && (
            <span className={tx.miniFigures}>
              {left != null && (
                <span className={left < 0 ? classes.slipOver : undefined}>
                  {t(left < 0 ? 'budget.slip.overShort' : 'budget.slip.leftShort', {
                    amount: leftMoney(Math.abs(left)),
                  })}
                </span>
              )}
              <span className={classes.slimSpent}>
                {t('budget.slip.spentShort', { amount: money(spent ?? 0) })}
              </span>
            </span>
          )}
          <ActionIcon
            variant="subtle"
            className={cx(tx.step, classes.slimUp)}
            aria-label={t('budget.slip.backToTop')}
            onClick={() => {
              scrollParentOf(slip.current)?.scrollTo({
                top: 0,
                behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
                  ? 'auto'
                  : 'smooth',
              });
            }}
          >
            <IconChevronUp size={20} stroke={1.7} />
          </ActionIcon>
        </div>
      </div>
      <BudgetSlip ref={slip} {...props} />
    </>
  );
}

/** Whether the slip has scrolled away under the top of the page's scrolling area (as Transactions' slim bar). */
function useAway(slip: RefObject<HTMLElement | null>) {
  const [away, setAway] = useState(false);
  useEffect(() => {
    const el = slip.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setAway(!!entry && !entry.isIntersecting);
      },
      { root: scrollParentOf(el), rootMargin: '-48px 0px 0px 0px' },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [slip]);
  return away;
}

/**
 * The month on the slip: ‹ the month › and Change total (Set a total) at the end of the row; what's left of the total
 * (over, or not spent of a past month) and what was spent big; the slip's bar for the share of the total spent; the
 * days to go and the part of the total in no group. A month not planned has only what was spent.
 */
const BudgetSlip = forwardRef<HTMLElement, SlipProps>(function BudgetSlip(
  { month, lines, loading, ratesMissing, onMonth, onEditTotal, income },
  ref,
) {
  const { t } = useTranslation();
  const year = month.slice(0, 4);

  return (
    <section ref={ref} className={cx(tx.slip, classes.slip)} aria-label={t('budget.slip.label')}>
      <div className={tx.slipRow}>
        <MonthStep month={month} step={-1} onMonth={onMonth} />
        <h1 className={cx(tx.periodName, classes.slipTitle)}>
          <span className={tx.monthLong}>{monthName(month)}</span>
          <span className={tx.monthShort} aria-hidden="true">
            {monthName(month, 'short')}
          </span>{' '}
          <span className={tx.year}>{year}</span>
        </h1>
        <MonthStep month={month} step={1} onMonth={onMonth} />
        {onEditTotal && lines && (
          // I-044: every planned month has its budget: it is only changed
          <UnstyledButton className={tx.add} onClick={onEditTotal}>
            <IconPencil size={20} stroke={1.7} aria-hidden />
            <span className={tx.addLabel}>Change budget</span>
          </UnstyledButton>
        )}
      </div>
      {lines ? (
        <Figures lines={lines} ratesMissing={ratesMissing} income={income} />
      ) : (
        loading && (
          <div className={tx.figuresLoading} aria-hidden="true">
            <span />
            <span />
          </div>
        )
      )}
    </section>
  );
});

function Figures({
  lines,
  ratesMissing,
  income,
}: {
  lines: MonthLines;
  ratesMissing: boolean;
  income?: number;
}) {
  const { t } = useTranslation();
  const { variant } = usePrototype();
  const expected = lines.total.budget;
  const earned =
    income != null && expected != null
      ? { income, expected, past: lines.month < thisMonth() }
      : undefined;
  const money = moneyIn(lines.currency);
  const { month } = lines;
  // A total kept in another currency (I-042): the total in it with the report currency beside it; what's left in
  // the report currency with the kept currency's figure under it; spent in the report currency (owner, 2026-12-11)
  const kept = lines.total.kept;
  const total = kept ?? lines.total;
  const keptMoney = moneyIn(kept?.currency ?? lines.currency);
  const inReport = lines.total.left != null;
  const left = inReport ? lines.total.left : total.left;
  const leftMoney = inReport ? money : keptMoney;
  const past = month < thisMonth();
  const share = lines.total.budget ? Math.round((lines.total.spent / lines.total.budget) * 100) : 0;
  const over = left != null && left < 0;
  const amounts =
    total.budget == null
      ? undefined
      : {
          total:
            kept && lines.total.budget
              ? t('budget.hero.keptTotal', {
                  total: keptMoney(kept.budget),
                  inMonth: money(lines.total.budget),
                })
              : money(total.budget),
        };
  return (
    <>
      {variant === 3 && earned && <EarnLedger {...earned} currency={lines.currency} />}
      <dl className={tx.figures}>
        {amounts && left != null && (
          <div>
            <dt>
              {over
                ? t('budget.hero.over', amounts)
                : past
                  ? t('budget.hero.notSpent', amounts)
                  : t('budget.hero.left', amounts)}
            </dt>
            {/* The total's own currency beside what's left, under it on a narrow slip (owner, 2026-12-11) */}
            <dd className={over ? classes.slipOver : undefined}>
              <span data-testid="month-left">{leftMoney(Math.abs(left))}</span>
              {kept && inReport && (
                <span className={classes.slipAbout}>
                  {t('budget.hero.leftAbout', { amount: keptMoney(Math.abs(kept.left)) })}
                </span>
              )}
            </dd>
          </div>
        )}
        <div>
          <dt>{t('budget.slip.spent')}</dt>
          <dd>{money(lines.total.spent)}</dd>
        </div>
      </dl>
      {total.budget != null && (
        <div
          className={tx.ratio}
          role="img"
          aria-label={t('budget.slip.share', { share: String(share) })}
        >
          <span style={{ '--share': `${String(Math.min(100, share))}%` } as CSSProperties} />
        </div>
      )}
      {variant === 2 && earned && <IncomeBar {...earned} />}
      {variant !== 3 && earned && (
        <p className={cx(tx.caption, s.incomeLine)}>
          <IncomeText {...earned} currency={lines.currency} />
        </p>
      )}
      <p className={tx.caption}>
        {past
          ? t('budget.hero.noCarry')
          : month === thisMonth()
            ? t('budget.hero.daysToGo', { count: daysLeft(month) })
            : ''}
        {lines.unplanned != null && lines.unplanned > 0 && (
          <>
            {' '}
            {variant === 4 ? (
              <>
                <b>{money(lines.unplanned)}</b> of the budget isn’t in any group.
              </>
            ) : (
              <Trans
                i18nKey="budget.slip.unplanned"
                values={{ amount: money(lines.unplanned) }}
                components={{ b: <b /> }}
              />
            )}
          </>
        )}
      </p>
      {ratesMissing && <p className={tx.caption}>{t('budget.ratesMissing')}</p>}
    </>
  );
}

interface Earned {
  /** The month's income in the report currency (so far, for this month). */
  income: number;
  /** The month's budget, what was expected, in the report currency. */
  expected: number;
  past: boolean;
}

/**
 * "Income so far: 32 000 of 50 000 ₴"; above the budget, what came in and how much more ("Income 52 000 ₴, 2 000 ₴
 * more than planned"). The budget doesn't grow with it (owner, 2026-12-11): the extra shows in saved money.
 */
function IncomeText({ income, expected, past, currency }: Earned & { currency: string }) {
  const money = moneyIn(currency);
  if (income > expected)
    return (
      <>
        Income <b>{money(income)}</b>,{' '}
        <span className={s.more}>{money(income - expected)} more than planned</span>
      </>
    );
  return (
    <>
      {past ? 'Income' : 'Income so far'}: <b>{money(income)}</b> of {money(expected)}
    </>
  );
}

/** Variant 2: the income as a second, thin bar under the spending's, filling towards the budget. */
function IncomeBar({ income, expected }: Earned) {
  const share = expected > 0 ? Math.round((income / expected) * 100) : 0;
  return (
    <div
      className={s.incomeBar}
      role="img"
      aria-label={`${String(share)} % of the expected income in`}
    >
      <span style={{ '--share': `${String(Math.min(100, share))}%` } as CSSProperties} />
    </div>
  );
}

/**
 * Variant 3 "Earn first": the slip's first line is what the month expects to earn and what came in, as the top of a
 * ledger, over a dashed rule; what's left and spent come under it.
 */
function EarnLedger({ income, expected, past, currency }: Earned & { currency: string }) {
  const money = moneyIn(currency);
  return (
    <dl className={s.ledger}>
      <div>
        <dt>Expect to earn</dt>
        <dd>{money(expected)}</dd>
      </div>
      <div className={s.ledgerIn}>
        <dt>{past ? 'Came in' : 'In so far'}</dt>
        <dd>
          {money(income)}
          {income > expected && <span className={s.more}> +{money(income - expected)}</span>}
        </dd>
      </div>
    </dl>
  );
}
