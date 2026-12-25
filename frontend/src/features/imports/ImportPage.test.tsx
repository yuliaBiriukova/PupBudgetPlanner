import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOADED, renderApp } from '../../test/render';
import { setScreenWidth } from '../../test/screen';
import { server } from '../../test/server';
import { DEFAULT_CATEGORIES } from '../categories/categoriesTestData';
import {
  MAX_FILE_BYTES,
  type ImportItem,
  type ImportPreview,
  type ImportProblem,
} from './importsApi';
import { IMPORTED, PREVIEW } from './importsTestData';

interface Fake {
  imports?: ImportItem[];
  preview?: ImportPreview;
  previewProblem?: ImportProblem;
  /** What saving answers instead of the import: a refusal, or a status with no body. */
  saveProblem?: ImportProblem | number;
  removeStatus?: number;
}

/**
 * What the page put in its forms, the last value under each name. MSW can't read a form with a file in jsdom, so the tests look
 * at the form itself; e2e/import.spec.ts sends a real one.
 */
const form = new Map<string, unknown>();

/** The imports API; gives back what the page sent to it. */
function importsServer({
  imports = [],
  preview = PREVIEW,
  previewProblem,
  saveProblem,
  removeStatus = 204,
}: Fake = {}) {
  let saved = imports;
  const sent = { previews: [] as string[], choices: [] as unknown[], removed: [] as string[] };
  const refused = (problem: ImportProblem) => HttpResponse.json({ problem }, { status: 400 });
  server.use(
    http.get('/api/categories', () => HttpResponse.json(DEFAULT_CATEGORIES)),
    http.get('/api/imports', () => HttpResponse.json(saved)),
    http.post('/api/imports/preview', ({ request }) => {
      sent.previews.push(request.headers.get('Content-Type')?.split(';')[0] ?? '');
      return previewProblem ? refused(previewProblem) : HttpResponse.json(preview);
    }),
    http.post('/api/imports', () => {
      sent.choices.push(JSON.parse(form.get('choices') as string));
      if (typeof saveProblem === 'number') return new HttpResponse(null, { status: saveProblem });
      if (saveProblem) return refused(saveProblem);
      saved = [{ ...IMPORTED, createdAt: new Date().toISOString() }];
      return HttpResponse.json(saved[0]);
    }),
    http.delete('/api/imports/:id', ({ params }) => {
      sent.removed.push(String(params.id));
      if (removeStatus === 204) saved = [];
      return new HttpResponse(null, { status: removeStatus });
    }),
  );
  return sent;
}

const file = (name = 'Home budget.xlsx') => new File(['x'], name);

async function selectFile(selected = file()) {
  await userEvent.upload(
    await screen.findByLabelText('Your file', { selector: 'input' }, LOADED),
    selected,
  );
}

const importButton = () => screen.findByRole('button', { name: 'Import 2025 and 2026' });

beforeEach(() => {
  setScreenWidth(1440);
  form.clear();
  vi.spyOn(FormData.prototype, 'append').mockImplementation((name: string, value: unknown) => {
    form.set(name, value);
  });
  document.cookie = 'XSRF-TOKEN=token-from-the-api; path=/';
});

afterEach(() => {
  vi.restoreAllMocks();
  document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
});

describe('the import page', () => {
  it('reads the file, asks where the missing categories go and imports it', async () => {
    const sent = importsServer();
    renderApp('/settings/import');
    await selectFile();

    // What was read, before anything is saved
    expect(
      await screen.findByText('21 are the same as yours. Select where the other 3 go.'),
    ).toBeInTheDocument();
    expect(sent.previews).toEqual(['multipart/form-data']);
    expect((form.get('file') as File).name).toBe('Home budget.xlsx');
    expect(screen.getByText('Home budget.xlsx')).toBeInTheDocument();

    // Import names what is left, and sends nothing
    await userEvent.click(await importButton());
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Select a category for Coffee, Fuel, Freelance.',
    );
    expect(sent.choices).toEqual([]);

    // One of the person's own, found by its name; the other two are created
    await userEvent.click(screen.getByRole('button', { name: 'Coffee: Select a category' }));
    await userEvent.type(await screen.findByLabelText('Search categories'), 'groc');
    await userEvent.click(screen.getByRole('button', { name: 'Groceries' }));
    expect(await screen.findByRole('button', { name: 'Coffee: Groceries' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Create the other 2' }));
    expect(screen.getByRole('button', { name: 'Fuel: New in Car' })).toBeInTheDocument();

    await userEvent.click(await importButton());
    expect(await screen.findByText('2025 and 2026 imported')).toBeInTheDocument();
    expect(sent.choices).toEqual([
      [
        { group: 'Daily living', category: 'Coffee', categoryId: 'group-3-1' },
        { group: 'Car', category: 'Fuel', categoryId: null },
        { group: 'Income', category: 'Freelance', categoryId: null },
      ],
    ]);
    // Back at the start, with the import on top
    expect(
      await screen.findByText('Home budget.xlsx, 214 entries, imported today'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Select a file' })).toBeInTheDocument();
  });

  it('offers an income only the income categories, creating it first', async () => {
    importsServer();
    renderApp('/settings/import');
    await selectFile();

    await userEvent.click(await screen.findByRole('button', { name: /^Freelance: Select/ }));
    expect(
      await screen.findByRole('button', { name: 'Create “Freelance” in Income' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salary' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Groceries' })).not.toBeInTheDocument();
  });

  it('shows a year at a time with its sums, skipped cells and months with entries by hand', async () => {
    importsServer();
    renderApp('/settings/import');
    await selectFile();

    expect(
      await screen.findByText(
        'One cell is skipped. Clothing in Mar 2025 has “?” in it, not a number.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /^Jan/ })).toHaveTextContent('+62 000 ₴−38 450 ₴');
    expect(screen.getAllByRole('row')).toHaveLength(14);

    // Of 2026 too, which isn't open: Import saves both years
    expect(
      screen.getByText(
        'Feb 2026 already has 12 transactions you added by hand. The import adds to them.',
      ),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: '2026' }));
    // Each currency on its own; a month with no income says 0
    expect(screen.getByRole('row', { name: /^Jan/ })).toHaveTextContent(
      '+66 000 ₴+$300−42 800 ₴−$45',
    );
    expect(screen.getByRole('row', { name: /^Feb/ })).toHaveTextContent('0−39 150 ₴');
  });

  it.each<[string, ImportProblem, string]>([
    ['another kind of file', { kind: 'NotExcel' }, '“Home budget.xlsx” isn’t an Excel file.'],
    [
      'a currency it doesn’t know',
      { kind: 'Currency', sheet: '2025', row: 12, value: 'грн' },
      'Row 12 of the sheet 2025 has “грн” as its currency.',
    ],
    [
      'no currency',
      { kind: 'Currency', sheet: '2025', row: 12 },
      'Row 12 of the sheet 2025 has no currency.',
    ],
    [
      'years imported before',
      { kind: 'AlreadyImported', years: [2024, 2025] },
      '2024 and 2025 are already imported.',
    ],
    [
      'two sheets for a year',
      { kind: 'RepeatedYear', sheet: '2025' },
      '“Home budget.xlsx” has two sheets for 2025.',
    ],
    [
      'amounts that are all texts',
      {
        kind: 'AllSkipped',
        skipped: { year: 2025, month: 1, category: 'Food', value: '9 000', reason: 'NotANumber' },
      },
      'Nothing in “Home budget.xlsx” can be imported. Food in Jan 2025 has “9 000” in it, not a number.',
    ],
  ])('says what is wrong with %s, and takes another file', async (_, problem, text) => {
    importsServer({ previewProblem: problem });
    renderApp('/settings/import');
    await selectFile();

    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(screen.getByRole('button', { name: 'Select a file' })).toBeEnabled();
  });

  it('refuses a file over 2 MB without sending it', async () => {
    const sent = importsServer();
    renderApp('/settings/import');
    const big = file();
    Object.defineProperty(big, 'size', { value: MAX_FILE_BYTES + 1 });
    await selectFile(big);

    expect(await screen.findByRole('alert')).toHaveTextContent('“Home budget.xlsx” is too big.');
    expect(sent.previews).toEqual([]);
  });

  it('says when the categories didn’t load, offers nothing to create, and tries again', async () => {
    importsServer();
    server.use(http.get('/api/categories', () => new HttpResponse(null, { status: 500 })));
    renderApp('/settings/import');
    await selectFile();
    await userEvent.click(await screen.findByRole('button', { name: /^Coffee: Select/ }));

    expect(await screen.findByText(/^Couldn’t load your categories\./)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Create “/ })).not.toBeInTheDocument();

    server.use(http.get('/api/categories', () => HttpResponse.json(DEFAULT_CATEGORIES)));
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Groceries' })).toBeInTheDocument();
  });

  it('keeps the file and the selected categories when saving fails', async () => {
    importsServer({ saveProblem: 503 });
    renderApp('/settings/import');
    await selectFile();
    await userEvent.click(await screen.findByRole('button', { name: 'Create all 3' }));
    await userEvent.click(await importButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t send the file. Check the connection and try again.',
    );
    expect(screen.getByRole('button', { name: 'Coffee: New in Daily living' })).toBeInTheDocument();
  });

  it('says which group is hidden when a new category can’t go in it', async () => {
    importsServer({ saveProblem: { kind: 'HiddenGroup', value: 'Car' } });
    renderApp('/settings/import');
    await selectFile();
    await userEvent.click(await screen.findByRole('button', { name: 'Create all 3' }));
    await userEvent.click(await importButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Car is hidden, so nothing new can go in it.',
    );
  });

  it('removes an import after a question', async () => {
    const sent = importsServer({ imports: [IMPORTED] });
    renderApp('/settings/import');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Remove import: 2025 and 2026' }, LOADED),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Remove this import?' });
    expect(within(dialog).getByText(/^Its 214 entries leave your reports\./)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove import' }));

    expect(await screen.findByText('Import removed')).toBeInTheDocument();
    expect(sent.removed).toEqual([IMPORTED.id]);
    await waitFor(() => {
      expect(screen.queryByText(/Home budget\.xlsx/)).not.toBeInTheDocument();
    });
  });

  it('keeps the import and says so when removing fails', async () => {
    importsServer({ imports: [IMPORTED], removeStatus: 500 });
    renderApp('/settings/import');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Remove import: 2025 and 2026' }, LOADED),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Remove this import?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove import' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Couldn’t remove the import.',
    );
  });

  it('is opened from Settings', async () => {
    importsServer();
    server.use(
      http.get('/api/settings', () =>
        HttpResponse.json({
          displayName: 'Olena',
          email: 'olena@example.com',
          reportCurrency: 'UAH',
        }),
      ),
    );
    renderApp('/settings');
    await userEvent.click(
      await screen.findByRole('link', { name: /^Import a spreadsheet/ }, LOADED),
    );
    expect(
      await screen.findByRole('heading', { name: 'Import a spreadsheet', level: 1 }, LOADED),
    ).toBeInTheDocument();
  });
});
