import { ActionIcon, UnstyledButton } from '@mantine/core';
import { IconChevronLeft, IconChevronRight, IconChevronUp, IconPencil } from '@tabler/icons-react';
import { forwardRef, useEffect, useRef, useState, type RefObject } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { cx } from '../../shared/ui/cx';
import { scrollParentOf } from '../../shared/ui/scrollParent';
import tx from '../transactions/TransactionsPage.module.css';
import { freeOf, moneyIn, monthName, shiftMonth, thisMonth, type MonthLines } from './budget';
import classes from './Budget.module.css';
import { MadeTip, NotCountedAside, type BudgetMadeOf } from './BudgetMade';
import { FreeBar, SlimFree } from './FreeBar';
import free from './FreeBar.module.css';

interface SlipProps {
  month: string;
  /** None while the month loads (`loading`) or when it couldn't be loaded. */
  lines?: MonthLines;
  loading?: boolean;
  ratesMissing: boolean;
  onMonth: (month: string) => void;
  /** Change budget: only on a planned month, which always has its budget (I-044). */
  onEditTotal?: () => void;
  /** The month's income so far, in the report currency, for the line under the bar (I-044); a planned month. */
  income?: number;
  /** The incomes added to the month's budget (I-049): its figure says how it is made. */
  made?: BudgetMadeOf;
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
            {/* A phone: the month without its year, so left and free keep their room (I-051; the slip has the year) */}
            <span className={classes.titleShort} aria-hidden>
              {monthName(month, 'short')}
            </span>
          </span>
          <MonthStep month={month} step={1} onMonth={onMonth} />
          {money && leftMoney && (
            <span className={cx(tx.miniFigures, free.stackOnPhone)}>
              {left != null && (
                <span className={left < 0 ? classes.slipOver : undefined}>
                  {t(left < 0 ? 'budget.slip.overShort' : 'budget.slip.leftShort', {
                    amount: leftMoney(Math.abs(left)),
                  })}
                </span>
              )}
              {/* I-051: the month's free money next to what's left */}
              <SlimFree lines={lines} />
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
 * The month on the slip: ‹ the month › and Change budget at the end of the row; what's left of the month's budget (over,
 * or not spent of a past month) and what was spent big; the slip's bar for where the budget went and what's free, with
 * its key (I-051); the income against it (I-044). A month not planned has only what was spent.
 */
const BudgetSlip = forwardRef<HTMLElement, SlipProps>(function BudgetSlip(
  { month, lines, loading, ratesMissing, onMonth, onEditTotal, income, made },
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
          <UnstyledButton className={tx.add} onClick={onEditTotal}>
            <IconPencil size={20} stroke={1.7} aria-hidden />
            <span className={tx.addLabel}>{t('budget.slip.changeTotal')}</span>
          </UnstyledButton>
        )}
      </div>
      {lines ? (
        <Figures lines={lines} ratesMissing={ratesMissing} income={income} made={made} />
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
  made,
}: {
  lines: MonthLines;
  ratesMissing: boolean;
  income?: number;
  made?: BudgetMadeOf;
}) {
  const { t } = useTranslation();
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
  // F-039: the Taxes jar's part is said on its own, "5 022 ₴ to taxes"
  const toTaxes = Math.round(lines.taxReserve);
  const intoJars = Math.max(0, lines.total.intoJars - toTaxes);
  const sum = freeOf(lines);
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
      <dl className={cx(tx.figures, classes.slipFigures)}>
        {amounts && left != null && (
          <div>
            <dt>
              {/* I-049: the budget's figure says how it is made, once an income was added to it */}
              {made && made.added.length > 0 && total.budget != null ? (
                <Trans
                  i18nKey={
                    over
                      ? 'budget.hero.overMade'
                      : past
                        ? 'budget.hero.notSpentMade'
                        : 'budget.hero.leftMade'
                  }
                  values={amounts}
                  components={{
                    total: <MadeTip {...made} budget={total.budget} money={keptMoney} />,
                  }}
                />
              ) : over ? (
                t('budget.hero.over', amounts)
              ) : past ? (
                t('budget.hero.notSpent', amounts)
              ) : (
                t('budget.hero.left', amounts)
              )}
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
          <dd>
            {money(lines.total.spent)}
            {/* What part of the budget went into jars (I-043): "Spent 12 000 ₴, 15 000 ₴ into jars" */}
            {(intoJars > 0 || toTaxes > 0) && (
              <span className={classes.slipAbout} data-testid="month-into-jars">
                {intoJars > 0 && toTaxes > 0
                  ? t('budget.slip.intoJarsAndTaxes', {
                      amount: money(intoJars),
                      taxes: money(toTaxes),
                    })
                  : intoJars > 0
                    ? t('budget.slip.intoJars', { amount: money(intoJars) })
                    : t('budget.slip.toTaxes', { amount: money(toTaxes) })}
              </span>
            )}
            {/* I-053: what was left out of the budget, so the spending isn't hidden */}
            {made?.notCounted && made.notCounted.length > 0 && (
              <span className={classes.slipAbout}>
                <NotCountedAside notCounted={made.notCounted} money={money} />
              </span>
            )}
          </dd>
        </div>
      </dl>
      {/* I-051: the bar shows where the budget went and what's free; its key says how much */}
      {sum && <FreeBar lines={lines} sum={sum} />}
      {income != null && lines.total.budget != null && (
        <p className={cx(tx.caption, classes.incomeLine)} data-testid="month-income">
          <IncomeLine income={income} budget={lines.total.budget} past={past} money={money} />
        </p>
      )}
      {/* No "X days to go" (owner, 2026-12-13): the bar's key says what's free, in place of "… isn't planned in any
          group" and I-050's "Over-planned by …" */}
      {past && <p className={tx.caption}>{t('budget.hero.noCarry')}</p>}
      {ratesMissing && <p className={tx.caption}>{t('budget.ratesMissing')}</p>}
    </>
  );
}

/**
 * The month's income against its budget (I-044), in the report currency: "Income so far: 32 000 ₴ of 45 000 ₴" (a
 * past month "Income: …"); above it, what came in and how much more, in the slip's green. The budget doesn't grow with
 * it (owner, 2026-12-11): the extra shows in saved money.
 */
function IncomeLine({
  income,
  budget,
  past,
  money,
}: {
  income: number;
  budget: number;
  past: boolean;
  money: (amount: number) => string;
}) {
  // Rounded as shown, so 45 000.4 isn't "0 ₴ more"
  const more = Math.round(income) - Math.round(budget);
  if (more > 0)
    return (
      <Trans
        i18nKey="budget.slip.incomeMore"
        values={{ income: money(income), more: money(more) }}
        components={{ b: <b />, more: <span className={classes.incomeMore} /> }}
      />
    );
  return (
    <Trans
      i18nKey={past ? 'budget.slip.incomePast' : 'budget.slip.incomeSoFar'}
      values={{ income: money(income), budget: money(budget) }}
      components={{ b: <b /> }}
    />
  );
}
