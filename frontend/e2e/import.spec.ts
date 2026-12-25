import { readFile } from 'node:fs/promises';
import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test';
import en from '../src/shared/i18n/locales/en.json' with { type: 'json' };
import { antiforgery, BASE_URL, newPerson, signUpThroughApi } from './auth.ts';
import { workbook } from './workbook.ts';

// Each run starts with a person of its own; cleanup.teardown.ts deletes them with their imports
test.use({ storageState: { cookies: [], origins: [] } });

/** Last year in Kyiv: whole, so no month of the file is still to come. */
const year =
  Number(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric' }).format(
      new Date(),
    ),
  ) - 1;

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const HEADER = ['Group', 'Category', 'Currency', ...MONTHS];

interface Line {
  months: (number | null)[];
  total: number | null;
}

interface Report {
  groups: { name: string; categories: { name: string; amounts: Line }[] }[];
  summary: { income: Line; expenses: Line; net: Line; balance: Line; otherChanges: Line };
}

async function get<T>(request: APIRequestContext, url: string): Promise<T> {
  const response = await request.get(url);
  expect(response.ok(), `${url}: ${String(response.status())}`).toBe(true);
  return (await response.json()) as T;
}

async function send<T>(
  request: APIRequestContext,
  method: 'post' | 'put',
  url: string,
  data: object,
): Promise<T | null> {
  const response = await request[method](url, { headers: await antiforgery(request), data });
  expect(response.ok(), `${url}: ${String(response.status())}`).toBe(true);
  return response.status() === 204 ? null : ((await response.json()) as T);
}

const fileInput = (page: Page) => page.locator('input[type="file"]');
const toast = (page: Page, text: string) => page.getByRole('alert').filter({ hasText: text });

test('a person imports a year from a spreadsheet, sees it in the report, then removes it', async ({
  page,
}) => {
  expect((await signUpThroughApi(page.request, newPerson('import'))).ok()).toBe(true);
  const account = await page.request.post('/api/accounts', {
    headers: await antiforgery(page.request),
    data: {
      name: 'Wallet',
      currency: 'UAH',
      source: 'Cash',
      sourceName: null,
      bankName: null,
      openingBalance: 10_000,
      openingDate: `${String(year)}-02-01`,
      cardStyle: 'Envelope',
    },
  });
  expect(account.ok()).toBe(true);
  const total = async () =>
    (await get<{ total: number }>(page.request, '/api/accounts/total')).total;
  expect(await total()).toBe(10_000);

  // From Settings, as a person finds it
  await page.goto('/settings');
  await page.getByRole('link', { name: en.imports.title }).click();
  await expect(page.getByRole('heading', { name: en.imports.title, level: 1 })).toBeVisible();

  const file = workbook('Made-up budget.xlsx', [
    [
      String(year),
      [
        HEADER,
        ['Income', 'Salary', 'UAH', 50_000, 51_000],
        ['Daily living', 'Food', 'UAH', 7_400, 8_100],
        // Not among their categories: created with the import
        ['Daily living', 'Coffee', 'UAH', 650, '?'],
      ],
    ],
    // Not a year: ignored
    ['Notes', [['Something else']]],
  ]);
  await fileInput(page).setInputFiles(file);

  // What was read, before anything is saved
  await expect(page.getByText(`“?”`)).toBeVisible();
  await expect(page.getByRole('row', { name: /^Jan/ })).toContainText(/\+50\s000\s₴.*−8\s050\s₴/);
  await page.getByRole('button', { name: `Coffee: ${en.imports.selectCategory}` }).click();
  await page.getByRole('button', { name: 'Create “Coffee” in Daily living' }).click();
  await expect(page.getByRole('button', { name: 'Coffee: New in Daily living' })).toBeVisible();
  await page.getByRole('button', { name: `Import ${String(year)}` }).click();
  await expect(toast(page, `${String(year)} imported`)).toBeVisible();
  await expect(page.getByText('Made-up budget.xlsx, 5 entries, imported today')).toBeVisible();

  // In the yearly report; the balances stay as they were
  const report = () => get<Report>(page.request, `/api/reports/year?year=${String(year)}`);
  const imported = await report();
  expect(imported.summary.income.months.slice(0, 3).map(Number)).toEqual([50_000, 51_000, 0]);
  expect(imported.summary.expenses.months.slice(0, 3).map(Number)).toEqual([8_050, 8_100, 0]);
  // January is before the account was opened: no balance, not 0
  expect(imported.summary.balance.months).toEqual([null, ...Array<number>(11).fill(10_000)]);
  expect(imported.summary.otherChanges.months.slice(0, 2)).toEqual([null, 10_000 - 42_900]);
  const coffee = imported.groups
    .flatMap((group) => group.categories)
    .find((category) => category.name === 'Coffee');
  expect(coffee?.amounts.months.slice(0, 2).map(Number)).toEqual([650, 0]);
  expect(await total()).toBe(10_000);
  await page.goto(`/reports?month=${String(year)}-02`);
  await expect(page.getByRole('region', { name: 'Daily living' })).toContainText(/8\s100\s₴/);

  // The same year isn't taken twice
  await page.goto('/settings/import');
  await fileInput(page).setInputFiles(file);
  await expect(page.getByText(`${String(year)} is already imported.`)).toBeVisible();

  // Removed as a whole: the report is empty again, and the new category stays
  await page.getByRole('button', { name: `Remove import: ${String(year)}` }).click();
  await page
    .getByRole('dialog', { name: en.imports.removeTitle })
    .getByRole('button', { name: en.imports.remove })
    .click();
  await expect(toast(page, en.imports.removed)).toBeVisible();
  await expect(page.getByText(`${String(year)} is already imported.`)).toHaveCount(0);
  expect(Number((await report()).summary.income.total)).toBe(0);
  const categories = await get<{ groups: { categories: { name: string }[] }[] }>(
    page.request,
    '/api/categories',
  );
  expect(categories.groups.flatMap((group) => group.categories).map((c) => c.name)).toContain(
    'Coffee',
  );
});

test('the template has the person’s categories and can be sent back, and another file is refused', async ({
  page,
}) => {
  expect((await signUpThroughApi(page.request, newPerson('import-file'))).ok()).toBe(true);
  await page.goto('/settings/import');

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: en.imports.download }).click();
  const template = await download;
  expect(template.suggestedFilename()).toBe('Pup Budget template.xlsx');

  // The API reads its own template: in the right shape, with nothing typed yet
  await fileInput(page).setInputFiles({
    name: 'Pup Budget template.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: await readFile(await template.path()),
  });
  await expect(page.getByText('has no amounts in it.')).toBeVisible();

  await fileInput(page).setInputFiles({
    name: 'photo.xlsx',
    mimeType: 'image/png',
    buffer: Buffer.from('not a workbook'),
  });
  await expect(page.getByText('“photo.xlsx” isn’t an Excel file.')).toBeVisible();
});

test('an import changes only the reports, and the family sees it without the private categories', async ({
  page,
  isMobile,
}) => {
  // Through the API: once on the desktop is enough
  test.skip(isMobile, 'The API is the same on the phone');
  // Two people and about 60 requests, each to a database far away locally
  test.slow();
  const olena = page.request;
  expect((await signUpThroughApi(olena, newPerson('import-owner'))).ok()).toBe(true);
  await send(olena, 'post', '/api/family', { name: 'E2E Import' });
  const link = await send<{ token: string }>(olena, 'post', '/api/family/invitations', {
    note: 'E2E import',
  });
  const andriy = await playwrightRequest.newContext({ baseURL: BASE_URL });
  try {
    expect((await signUpThroughApi(andriy, newPerson('import-member'))).ok()).toBe(true);
    await send(andriy, 'post', '/api/family/join', { token: link?.token });

    // Olena has a taxed account, a month with a budget and a jar, so an import that counted there would show
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date());
    const month = today.slice(0, 7);
    const account = await send<{ id: string }>(olena, 'post', '/api/accounts', {
      name: 'Card',
      currency: 'UAH',
      source: 'Cash',
      sourceName: null,
      bankName: null,
      openingBalance: 5_000,
      openingDate: `${month}-01`,
      cardStyle: 'Envelope',
    });
    await send(olena, 'post', '/api/taxes/preset', {});
    await send(olena, 'put', '/api/taxes/taxed', { accounts: [account?.id], categories: [] });
    await send(olena, 'put', '/api/budget/total', { month, amount: 20_000 });
    await send(olena, 'post', '/api/jars', {
      name: 'Trip',
      icon: 'Car',
      color: 'Blue',
      currency: 'UAH',
      goal: 9_000,
      by: null,
      note: null,
    });
    const categories = await get<{ groups: { categories: { id: string; name: string }[] }[] }>(
      olena,
      '/api/categories',
    );
    const books = categories.groups.flatMap((g) => g.categories).find((c) => c.name === 'Books');
    await send(olena, 'put', `/api/family/privacy/categories/${books?.id ?? ''}`, {
      isPrivate: true,
    });

    const untouched = async () => ({
      accounts: await get(olena, '/api/accounts'),
      budget: await get(olena, `/api/budget?month=${month}`),
      familyBudget: await get(olena, `/api/budget/family?month=${month}`),
      jars: await get(olena, '/api/jars'),
      taxes: await get(olena, '/api/taxes'),
      transactions: await get(olena, '/api/transactions'),
      andriysReport: await get(andriy, `/api/reports/month?month=${month}`),
      andriysImports: await get(andriy, '/api/imports'),
      andriysAccounts: await get(andriy, '/api/accounts'),
    });
    // One added by hand in the month the file has too
    const all = categories.groups.flatMap((g) => g.categories);
    const food = all.find((c) => c.name === 'Food')?.id ?? '';
    await send(olena, 'post', '/api/transactions', {
      type: 'Expense',
      date: today,
      accountId: account?.id,
      categoryId: food,
      amount: 250,
      note: 'E2E',
    });
    const before = await untouched();

    // This month's sums
    const at = Number(month.slice(5)) - 1;
    const row = (group: string, category: string, amount: number) => [
      group,
      category,
      'UAH',
      ...MONTHS.map((_, index) => (index === at ? amount : null)),
    ];
    const file = workbook('Family.xlsx', [
      [
        month.slice(0, 4),
        [
          HEADER,
          row('Income', 'Salary', 30_000),
          row('Daily living', 'Food', 4_000),
          row('Entertainment', 'Books', 700),
        ],
      ],
    ]);
    const headers = await antiforgery(olena);
    const preview = await olena.post('/api/imports/preview', { headers, multipart: { file } });
    expect(((await preview.json()) as { byHand: object[] }).byHand).toEqual([
      { year: Number(month.slice(0, 4)), month: at + 1, transactions: 1 },
    ]);
    // Saved twice at once: one import, and the other is told why not
    const save = () => olena.post('/api/imports', { headers, multipart: { file, choices: '[]' } });
    const twice = await Promise.all([save(), save()]);
    expect(twice.map((response) => response.status()).sort()).toEqual([200, 400]);
    const refused = twice.find((response) => response.status() === 400);
    expect(((await refused?.json()) as { problem: { kind: string } }).problem.kind).toBe(
      'AlreadyImported',
    );
    const saved = (await twice.find((response) => response.ok())?.json()) as { id: string };

    expect(await untouched()).toEqual(before);
    const expenses = async (who: APIRequestContext, query = '') =>
      Number(
        (await get<Report>(who, `/api/reports/month?month=${month}${query}`)).summary.expenses
          .total,
      );
    expect(await expenses(olena)).toBe(4_950);
    // Books are private: Olena's own family report has them, Andriy's hasn't
    expect(await expenses(olena, '&who=family')).toBe(4_950);
    expect(await expenses(andriy, '&who=family')).toBe(4_250);

    // Nobody else can remove it
    const remove = async (who: APIRequestContext) =>
      (await who.delete(`/api/imports/${saved.id}`, { headers: await antiforgery(who) })).status();
    expect(await remove(andriy)).toBe(404);
    expect(await expenses(olena)).toBe(4_950);
    expect(await remove(olena)).toBe(204);
    expect(await expenses(olena)).toBe(250);
    expect(await untouched()).toEqual(before);

    // Imported again and left: a category it uses is hidden, not deleted, and the clean-up deletes Olena with it all
    expect((await save()).status()).toBe(200);
    const removed = await olena.delete(`/api/categories/${books?.id ?? ''}`, { headers });
    expect(removed.ok()).toBe(true);
    const after = await get<{ groups: { categories: { id: string; isHidden: boolean }[] }[] }>(
      olena,
      '/api/categories',
    );
    expect(
      after.groups.flatMap((g) => g.categories).find((c) => c.id === books?.id)?.isHidden,
    ).toBe(true);
    expect(await expenses(olena)).toBe(4_950);
  } finally {
    await andriy.dispose();
  }
});
