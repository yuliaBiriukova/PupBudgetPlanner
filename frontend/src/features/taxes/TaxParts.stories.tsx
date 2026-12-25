import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router';
import { expect, userEvent, within } from 'storybook/test';
import { MockFetch, type MockRoutes } from '../../test/mockFetch';
import { OVERVIEW } from '../accounts/accountsTestData';
import { thisMonth } from '../budget/budget';
import { toMonthBudget } from '../budget/budgetApi';
import { DEFAULT_CATEGORIES } from '../categories/categoriesTestData';
import { toJar } from '../jars/jarsApi';
import { TransactionFormProvider } from '../transactions/TransactionFormProvider';
import { today } from '../transactions/days';
import { TaxRow } from './BudgetTaxes';
import { TaxHint, TaxPay } from './FormTaxes';
import { ReserveDialog } from './ReserveDialog';
import {
  familyMonthWithTaxes,
  LAST_QUARTER,
  monthWithTaxes,
  TAX_SETTINGS,
  TAXES_JAR,
} from './taxesTestData';
import { toSettings } from './taxesApi';

/**
 * F-039's parts outside the Taxes page: the Budget page's Taxes row, the tax an income brings, *Paid from* for a tax
 * payment and the Taxes jar's window, each with a fake API: Olena's preset taxes and her Taxes jar.
 */
function Parts({
  part,
}: {
  part: 'row' | 'family' | 'hint' | 'dollars' | 'pay' | 'payNoRate' | 'payChanged' | 'jar';
}) {
  const routes: MockRoutes = {
    '/api/taxes': { json: TAX_SETTINGS },
    '/api/budget': { json: monthWithTaxes(thisMonth()) },
    '/api/accounts': { json: OVERVIEW },
    '/api/categories': { json: DEFAULT_CATEGORIES },
    'PUT /api/taxes/month': { json: TAX_SETTINGS },
    'POST /api/taxes/quarters/{quarter}/close': { json: TAX_SETTINGS },
  };
  const tax = toMonthBudget(monthWithTaxes(thisMonth())).tax;
  const family = familyMonthWithTaxes(thisMonth());
  const familyTax = toMonthBudget(family.month).tax;
  return (
    <MemoryRouter>
      <MockFetch routes={routes}>
        <TransactionFormProvider>
          {part === 'row' && tax && <TaxRow month={thisMonth()} tax={tax} paid={0} />}
          {part === 'family' && familyTax && (
            <TaxRow month={thisMonth()} tax={familyTax} paid={0} people={family.people} />
          )}
          {part === 'hint' && (
            <TaxHint amount={52_000} currency="UAH" accountId="mono" categoryId={null} />
          )}
          {part === 'dollars' && (
            <TaxHint amount={1_330} currency="USD" accountId="mono" categoryId={null} />
          )}
          {(part === 'pay' || part === 'payNoRate' || part === 'payChanged') && (
            <TaxPay
              settings={toSettings(TAX_SETTINGS)}
              amount={part === 'payNoRate' ? null : 5_706}
              paymentId={part === 'payChanged' ? 'tr-esv' : undefined}
              date={today()}
              fromReserve
              quarter={LAST_QUARTER}
              onFromReserve={() => undefined}
              onQuarter={() => undefined}
            />
          )}
          {part === 'jar' && (
            <ReserveDialog
              jar={toJar(TAXES_JAR)}
              onClose={() => undefined}
              onTakeOut={() => undefined}
            />
          )}
        </TransactionFormProvider>
      </MockFetch>
    </MemoryRouter>
  );
}

const meta = {
  title: 'Taxes/Tax parts',
  component: Parts,
  args: { part: 'row' },
} satisfies Meta<typeof Parts>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The month's taxes as the Taxes row: all quarterly, set aside in the Taxes jar; it opens the month's taxes. */
export const BudgetRow: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByTestId('budget-taxes'));
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole('dialog', { name: /taxes$/ }),
    ).toBeInTheDocument();
  },
};

/** The family's Taxes row (B-035): it opens each member's taxes and the sum of all, with *Change my taxes*. */
export const FamilyRow: Story = {
  args: { part: 'family' },
  play: async ({ canvasElement }) => {
    await userEvent.click(await within(canvasElement).findByTestId('budget-taxes'));
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole('button', {
        name: 'Change my taxes',
      }),
    ).toBeInTheDocument();
  },
};

/** Under an income into a taxed account: "Tax 6%: 3 120 ₴", each tax's part on a hover or a tap. */
export const IncomeHint: Story = {
  args: { part: 'hint' },
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('tax-hint')).toHaveTextContent(
      /^Tax 6%:/,
    );
  },
};

/** Under an income into a dollar account: the tax in dollars, as the income is (B-037). */
export const IncomeHintDollars: Story = {
  args: { part: 'dollars' },
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('tax-hint')).toHaveTextContent(
      /^Tax 6%: \$80/,
    );
  },
};

/** A tax payment: paid from the last quarter, still open, or the month's budget. */
export const PaidFrom: Story = { args: { part: 'pay' } };

/** A payment from a dollar account while there is no rate for it: only what the reserve has (B-038). */
export const PaidFromNoRate: Story = { args: { part: 'payNoRate' } };

/** A saved payment opened to be changed: the reserve as before it was paid (B-039). */
export const PaidFromChanged: Story = {
  args: { part: 'payChanged' },
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('tax-pay')).toHaveTextContent(
      '15 066 ₴ in the tax reserve. 9 360 ₴ stays',
    );
  },
};

/** The Taxes jar: its two quarters, the last one half paid, and *Pay taxes*. */
export const TaxesJar: Story = {
  args: { part: 'jar' },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole('button', { name: 'Pay taxes' }),
    ).toBeInTheDocument();
  },
};
