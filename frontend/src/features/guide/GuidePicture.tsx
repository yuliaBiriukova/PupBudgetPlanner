import { IconArrowRight } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { formatMoney } from '../../shared/format/money';
import { AccountCard } from '../accounts/AccountCard';
import { SignedAmount } from '../transactions/SignedAmount';
import receipt from '../transactions/TransactionsPage.module.css';
import type { Transaction } from '../transactions/transactionsApi';
import classes from './Guide.module.css';
import type { GuidePage } from './guidePages';

/** The example of a page, made of the app's own parts. */
export function GuidePicture({ page }: { page: GuidePage }) {
  switch (page) {
    case 'accounts':
      return <AccountsPicture />;
    case 'transactions':
      return <TransactionsPicture />;
    case 'budget':
      return <BudgetPicture />;
    case 'reports':
      return <ReportsPicture />;
    case 'family':
      return <FamilyPicture />;
  }
}

function AccountsPicture() {
  const { t } = useTranslation();
  return (
    <>
      <AccountCard
        name={t('guide.example.card')}
        meta={t('guide.example.bank')}
        balance={18500}
        currency="UAH"
        cardStyle="Solid"
      />
      <AccountCard
        name={t('guide.example.wallet')}
        meta={t('guide.example.cash')}
        balance={2400}
        currency="UAH"
        cardStyle="Envelope"
      />
    </>
  );
}

function TransactionsPicture() {
  const { t } = useTranslation();
  const card = t('guide.example.card');
  return (
    <section className={receipt.paper}>
      <h3 className={receipt.receiptDay}>{t('guide.example.today')}</h3>
      <div className={receipt.rule} role="presentation" />
      <Line type="Expense" name={t('guide.example.groceries')} amount={640} from={card} />
      <Line type="Income" name={t('guide.example.salary')} amount={32000} from={card} />
      <Line
        type="Transfer"
        name={t('guide.example.transfer')}
        amount={2000}
        from={card}
        to={t('guide.example.wallet')}
      />
    </section>
  );
}

/** One line of the receipt: what it was, how much, the account, and for a transfer the one it went to. */
function Line({
  name,
  type,
  amount,
  from,
  to,
}: {
  name: string;
  type: Transaction['type'];
  amount: number;
  from: string;
  to?: string;
}) {
  return (
    <div className={receipt.line}>
      <span className={receipt.lineName}>{name}</span>
      <span className={receipt.leader} />
      <span className={receipt.lineAmount}>
        <SignedAmount
          transaction={{
            type,
            amount,
            currency: 'UAH',
            toAmount: null,
            toCurrency: null,
            accountId: from,
            toAccountId: to ?? null,
          }}
        />
      </span>
      <span className={receipt.lineNote}>
        <span>{from}</span>
        {to && (
          <>
            <IconArrowRight size={16} stroke={1.7} />
            <span>{to}</span>
          </>
        )}
      </span>
    </div>
  );
}

function BudgetPicture() {
  const { t } = useTranslation();
  return (
    <div className={classes.example}>
      <p className={classes.exampleLabel}>{t('guide.example.income')}</p>
      <p className={classes.exampleTotal}>{formatMoney(40000, 'UAH')}</p>
      <Amount name={t('guide.example.rent')} amount={15000} of={40000} />
      <Amount name={t('guide.example.groceries')} amount={12000} of={40000} />
      <Amount name={t('guide.example.cafes')} amount={4000} of={40000} />
      <div className={classes.exampleFree}>
        <span>{t('guide.example.free')}</span>
        <span>{formatMoney(9000, 'UAH')}</span>
      </div>
    </div>
  );
}

function ReportsPicture() {
  const { t } = useTranslation();
  return (
    <div className={classes.example}>
      <p className={classes.exampleLabel}>{t('guide.example.spent')}</p>
      <p className={classes.exampleTotal}>{formatMoney(25390, 'UAH')}</p>
      <Amount name={t('guide.example.rent')} amount={15000} of={15000} spent />
      <Amount name={t('guide.example.groceries')} amount={8240} of={15000} spent />
      <Amount name={t('guide.example.cafes')} amount={2150} of={15000} spent />
    </div>
  );
}

/** A category's amount with its share as a bar. */
function Amount({
  name,
  amount,
  of,
  spent = false,
}: {
  name: string;
  amount: number;
  of: number;
  spent?: boolean;
}) {
  return (
    <div>
      <div className={classes.exampleLine}>
        <span>{name}</span>
        <span>{formatMoney(amount, 'UAH')}</span>
      </div>
      <div className={classes.bar} data-spent={spent || undefined}>
        <div style={{ width: `${String((amount / of) * 100)}%` }} />
      </div>
    </div>
  );
}

function FamilyPicture() {
  const { t } = useTranslation();
  return (
    <div className={classes.example}>
      <p className={classes.exampleLabel}>{t('guide.example.familySees')}</p>
      <div className={classes.exampleLine}>
        <span>{t('guide.example.yourTransactions')}</span>
        <span>{t('guide.example.everyTransaction')}</span>
      </div>
      <div className={classes.exampleLine}>
        <span>{t('guide.example.yourAccounts')}</span>
        <span>{t('guide.example.allShared')}</span>
      </div>
      <div className={classes.exampleLine}>
        <span>{t('guide.example.privateCategories')}</span>
        <span>{t('guide.example.none')}</span>
      </div>
    </div>
  );
}
