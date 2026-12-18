import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router';
import { expect, userEvent, within } from 'storybook/test';
import { MockFetch, type MockRoutes } from '../../test/mockFetch';
import { OVERVIEW } from '../accounts/accountsTestData';
import { DEFAULT_CATEGORIES } from '../categories/categoriesTestData';
import { TaxDialog } from './TaxDialog';
import { TaxesPage } from './TaxesPage';
import { NO_TAXES, TAX_SETTINGS } from './taxesTestData';

interface TaxesProps {
  /** `taxes`: the Ukrainian preset in use; `none`: no taxes yet, the preset offered. */
  data?: 'taxes' | 'none' | 'noCategory' | 'loading' | 'error';
}

/** The Taxes page (F-039) with a fake API: Olena's accounts, categories and taxes. */
function TaxesScreen({ data = 'taxes' }: TaxesProps) {
  const routes: MockRoutes = {
    '/api/taxes':
      data === 'loading'
        ? 'pending'
        : data === 'error'
          ? { status: 500 }
          : {
              json:
                data === 'none'
                  ? NO_TAXES
                  : data === 'noCategory'
                    ? { ...TAX_SETTINGS, categoryId: null }
                    : TAX_SETTINGS,
            },
    '/api/accounts': { json: OVERVIEW },
    '/api/categories': { json: DEFAULT_CATEGORIES },
    'POST /api/taxes/preset': { json: TAX_SETTINGS },
    'POST /api/taxes': { json: TAX_SETTINGS },
    'PUT /api/taxes/{id}': { json: TAX_SETTINGS },
    'DELETE /api/taxes/{id}': { json: TAX_SETTINGS },
    'PUT /api/taxes/taxed': { json: TAX_SETTINGS },
    'PUT /api/taxes/category': { json: TAX_SETTINGS },
    'POST /api/taxes/reset': { json: NO_TAXES },
  };
  return (
    <MemoryRouter initialEntries={['/taxes']}>
      <MockFetch routes={routes}>
        <main>
          <TaxesPage />
        </main>
      </MockFetch>
    </MemoryRouter>
  );
}

const desktop = { viewport: { value: 'desktop', isRotated: false } };

const meta = {
  title: 'Taxes/Taxes page',
  component: TaxesScreen,
  args: {},
} satisfies Meta<typeof TaxesScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The phone: the taxes as a small table, what is taxed, the tax category and Start over. */
export const Phone: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole('button', { name: /^Single tax 5% Quarterly/ }),
    ).toBeInTheDocument();
  },
};

export const Desktop: Story = { globals: desktop };

/** No taxes yet: the Ukrainian preset, or a tax of one's own. */
export const NoTaxes: Story = { args: { data: 'none' } };

/** Taxes, but no tax category yet (no *Taxes* category to start from): the select asks for one. */
export const NoTaxCategory: Story = {
  args: { data: 'noCategory' },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByPlaceholderText('Select a category'),
    ).toBeInTheDocument();
  },
};

export const Loading: Story = { args: { data: 'loading' } };

export const LoadError: Story = { args: { data: 'error' } };

/** A tax opened: ЄСВ, kept at the year's sum by the app, due by the 20th of the month after the quarter. */
export const TaxOpened: Story = {
  globals: desktop,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: /^ЄСВ/ }));
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole('dialog', { name: 'ЄСВ' }),
    ).toBeInTheDocument();
  },
};

/** A new tax, alone: no due date yet. */
export const NewTax: StoryObj<typeof TaxDialog> = {
  render: () => (
    <MockFetch routes={{ 'POST /api/taxes': { json: TAX_SETTINGS } }}>
      <TaxDialog onClose={() => undefined} />
    </MockFetch>
  ),
};
