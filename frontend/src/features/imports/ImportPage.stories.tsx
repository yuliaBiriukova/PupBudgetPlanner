import type { Meta, StoryObj } from '@storybook/react-vite';
import { useRef, useState } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { MockFetch, type MockRoutes } from '../../test/mockFetch';
import { DEFAULT_CATEGORIES } from '../categories/categoriesTestData';
import { ImportPage } from './ImportPage';
import type { ImportItem, ImportPreview, ImportProblem } from './importsApi';
import { IMPORTED, PREVIEW } from './importsTestData';

interface ScreenProps {
  imports?: ImportItem[] | 'loading' | 'error';
  preview?: ImportPreview;
  /** The API refuses the file. */
  problem?: ImportProblem;
  /** The file is never read (its button keeps loading). */
  reading?: boolean;
  categories?: 'loading' | 'error';
}

/** The import page with a fake API (F-040). */
function ImportScreen({
  imports = [],
  preview = PREVIEW,
  problem,
  reading,
  categories,
}: ScreenProps) {
  const saved = useRef(Array.isArray(imports) ? imports : []);
  const routes: MockRoutes = {
    '/api/imports': () =>
      imports === 'loading'
        ? 'pending'
        : imports === 'error'
          ? { status: 500 }
          : { json: saved.current },
    '/api/categories': () =>
      categories === 'loading'
        ? 'pending'
        : categories === 'error'
          ? { status: 500 }
          : { json: DEFAULT_CATEGORIES },
    'POST /api/imports/preview': () =>
      reading ? 'pending' : problem ? { status: 400, json: { problem } } : { json: preview },
    'POST /api/imports': () => {
      saved.current = [{ ...IMPORTED, createdAt: new Date().toISOString() }];
      return { json: saved.current[0] };
    },
    'DELETE /api/imports/{id}': () => {
      saved.current = [];
      return { status: 204 };
    },
  };
  const [router] = useState(() =>
    createMemoryRouter(
      [
        {
          path: '*',
          element: (
            <main>
              <ImportPage />
            </main>
          ),
        },
      ],
      { initialEntries: ['/settings/import'] },
    ),
  );
  return (
    <MockFetch routes={routes}>
      <RouterProvider router={router} />
    </MockFetch>
  );
}

const desktop = { viewport: { value: 'desktop', isRotated: false } };

const meta = {
  title: 'Settings/Import page',
  component: ImportScreen,
  args: {},
} satisfies Meta<typeof ImportScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Selects a file as the person does; the fake API answers whatever is in it. */
async function selectFile(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await userEvent.upload(
    await canvas.findByLabelText('Your file', { selector: 'input' }),
    new File(['x'], 'Home budget.xlsx'),
  );
  return canvas;
}

/** Nothing imported yet: the template and the place for the file. */
export const Phone: Story = {};

export const PhoneDark: Story = { globals: { colorScheme: 'dark' } };

export const Desktop: Story = { globals: desktop };

/** A read file: three categories to match, a skipped cell, the months. */
export const FileReadPhone: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await selectFile(canvasElement);
    await expect(
      await canvas.findByRole('button', { name: 'Coffee: Select a category' }),
    ).toBeVisible();
  },
};

export const FileReadDesktop: Story = { ...FileReadPhone, globals: desktop };

export const FileReadDesktopDark: Story = {
  ...FileReadPhone,
  globals: { ...desktop, colorScheme: 'dark' },
};

/** Where Coffee goes: creating it first, then the person's own. */
export const CategoryList: Story = {
  globals: desktop,
  play: async ({ canvasElement }) => {
    const canvas = await selectFile(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Coffee: Select a category' }));
    const create = await screen.findByRole('button', { name: 'Create “Coffee” in Daily living' });
    // It opens with a transition
    await waitFor(() => expect(create).toBeVisible());
  },
};

export const CategoriesLoading: Story = {
  args: { categories: 'loading' },
  play: async ({ canvasElement }) => {
    const canvas = await selectFile(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Coffee: Select a category' }));
    const loading = await screen.findByRole('status', { name: 'Loading your categories' });
    await waitFor(() => expect(loading).toBeVisible());
  },
};

export const CategoriesNotLoaded: Story = {
  args: { categories: 'error' },
  globals: desktop,
  play: async ({ canvasElement }) => {
    const canvas = await selectFile(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Coffee: Select a category' }));
    // After the app's tries again
    const failed = await screen.findByText(
      /^Couldn’t load your categories/,
      {},
      { timeout: 12_000 },
    );
    await waitFor(() => expect(failed).toBeVisible());
  },
};

/** Import pressed with categories left. */
export const CategoriesLeft: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await selectFile(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Import 2025 and 2026' }));
    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      'Select a category for Coffee, Fuel, Freelance.',
    );
  },
};

/** Several cells skipped, more than are named. */
export const ManySkipped: Story = {
  args: {
    preview: {
      ...PREVIEW,
      skipped: [1, 2, 3, 4, 5, 6, 7].map((month) => ({
        year: 2025,
        month,
        category: 'Clothing',
        value: '?',
        reason: 'NotANumber' as const,
      })),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = await selectFile(canvasElement);
    await expect(await canvas.findByText('And 2 more')).toBeVisible();
  },
};

export const FileRefused: Story = {
  args: { problem: { kind: 'Currency', sheet: '2025', row: 12, value: 'грн' } },
  play: async ({ canvasElement }) => {
    const canvas = await selectFile(canvasElement);
    await expect(await canvas.findByRole('alert')).toHaveTextContent('Row 12 of the sheet 2025');
  },
};

export const ReadingTheFile: Story = {
  args: { reading: true },
  play: async ({ canvasElement }) => {
    const canvas = await selectFile(canvasElement);
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: 'Select a file' })).toBeDisabled(),
    );
  },
};

export const Imported: Story = { args: { imports: [IMPORTED] } };

export const ImportedDesktop: Story = { args: { imports: [IMPORTED] }, globals: desktop };

export const RemoveQuestion: Story = {
  args: { imports: [IMPORTED] },
  globals: desktop,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Remove import: 2025 and 2026' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Remove this import?' });
    await waitFor(() => expect(dialog).toBeVisible());
  },
};

export const Loading: Story = { args: { imports: 'loading' } };

export const CouldNotLoad: Story = { args: { imports: 'error' } };
