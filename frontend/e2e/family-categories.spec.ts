import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test';
import en from '../src/shared/i18n/locales/en.json' with { type: 'json' };
import { openAddForm } from './add.ts';
import { antiforgery, BASE_URL, newPerson, signUpThroughApi } from './auth.ts';

// F-035. These tests sign up their own people: Olena, who starts the family, and Andriy, who joins it
test.use({ storageState: { cookies: [], origins: [] } });

/** Kyiv's today, as the API counts it: `yyyy-MM-dd`. */
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date());
const month = today.slice(0, 7);

async function post<T>(request: APIRequestContext, url: string, data: object): Promise<T | null> {
  const response = await request.post(url, { headers: await antiforgery(request), data });
  expect(response.ok(), `${url}: ${String(response.status())}`).toBe(true);
  return response.status() === 204 ? null : ((await response.json()) as T);
}

async function get<T>(request: APIRequestContext, url: string): Promise<T> {
  const response = await request.get(url);
  expect(response.ok(), `${url}: ${String(response.status())}`).toBe(true);
  return (await response.json()) as T;
}

interface Overview {
  inFamily: boolean;
  groups: {
    name: string;
    isFamily: boolean;
    categories: { id: string; name: string; isFamily: boolean }[];
  }[];
}

/** A person's category of this name, wherever it is. */
async function categoryNamed(request: APIRequestContext, name: string) {
  const overview = await get<Overview>(request, '/api/categories');
  return overview.groups.flatMap((group) => group.categories).find((c) => c.name === name);
}

/** Olena (the page's person) starts a family and Andriy joins it with her link. Returns Andriy's API. */
async function kovalenko(page: Page) {
  const olena = { ...newPerson('famcat-owner'), displayName: 'Olena' };
  expect((await signUpThroughApi(page.request, olena)).ok()).toBe(true);
  await post(page.request, '/api/family', { name: 'E2E Kovalenko' });
  const link = await post<{ token: string }>(page.request, '/api/family/invitations', {
    note: 'E2E Andriy',
  });

  const andriyApi = await playwrightRequest.newContext({ baseURL: BASE_URL });
  const andriy = { ...newPerson('famcat-member'), displayName: 'Andriy' };
  expect((await signUpThroughApi(andriyApi, andriy)).ok()).toBe(true);
  await post(andriyApi, '/api/family/join', { token: link?.token });
  return andriyApi;
}

/** Opens a group: its row on the phone (unless it is open), its button in the list on the desktop. */
async function openGroup(page: Page, isMobile: boolean, name: string) {
  if (isMobile) {
    const row = page.getByRole('button', { name: new RegExp(`^${name}`) });
    if ((await row.getAttribute('aria-expanded')) === 'false') await row.click();
  } else {
    await page
      .getByRole('navigation', { name: en.categories.groups })
      .getByRole('button', { name: new RegExp(`^${name}`) })
      .click();
  }
}

test('a family category added by one is everyone’s, and stays one row after a rename', async ({
  page,
  isMobile,
  browser,
}) => {
  const andriyApi = await kovalenko(page);
  try {
    // Joining linked the default sets: both see them as the family's
    const andriys = await get<Overview>(andriyApi, '/api/categories');
    expect(andriys.inFamily).toBe(true);
    expect(andriys.groups.find((group) => group.name === 'Daily living')?.isFamily).toBe(true);

    // Olena adds Pets from the family's run of Daily living
    await page.goto('/categories');
    await openGroup(page, isMobile, 'Daily living');
    await expect(page.getByText('The family’s: Andriy has them too').first()).toBeVisible();
    await page.getByRole('button', { name: 'Add a category to Daily living' }).click();
    const sheet = page.getByRole('dialog', { name: 'New family category' });
    await sheet.getByRole('textbox', { name: 'Name' }).fill('E2E Pets');
    await sheet.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByText('“E2E Pets” is added for you and Andriy')).toBeVisible();

    // Andriy has it too: he picks it in the quick-add form
    const pets = await categoryNamed(andriyApi, 'E2E Pets');
    expect(pets?.isFamily).toBe(true);
    // He has a wallet: the form needs an account
    const wallet = await post<{ id: string }>(andriyApi, '/api/accounts', {
      name: 'Wallet',
      currency: 'UAH',
      source: 'Cash',
      sourceName: null,
      bankName: null,
      openingBalance: 5_000,
      openingDate: `${month}-01`,
      cardStyle: 'Envelope',
    });
    const andriyBrowser = await browser.newContext({
      baseURL: BASE_URL,
      storageState: await andriyApi.storageState(),
      viewport: page.viewportSize(),
      isMobile,
      hasTouch: isMobile,
    });
    try {
      const andriy = await andriyBrowser.newPage();
      await andriy.goto('/');
      const form = en.transactions.form;
      const add = await openAddForm(andriy, isMobile);
      await add.getByRole('button', { name: form.allCategories }).click();
      await andriy.getByLabel(form.searchCategories).fill('e2e pets');
      await andriy
        .getByRole('dialog', { name: form.category })
        .getByRole('button', { name: 'E2E Pets' })
        .click();
      await expect(add.getByRole('radio', { name: 'E2E Pets' })).toBeChecked();
    } finally {
      await andriyBrowser.close();
    }

    // ...and spends in it
    await post(andriyApi, '/api/transactions', {
      type: 'Expense',
      date: today,
      accountId: wallet?.id,
      categoryId: pets?.id,
      amount: 450,
      note: null,
    });

    // Olena renames it: Andriy's copy follows
    await page.getByRole('button', { name: 'E2E Pets', exact: true }).click();
    const edit = page.getByRole('dialog', { name: 'Edit category' });
    await expect(edit.getByText('You and Andriy have it')).toBeVisible();
    await edit.getByRole('textbox', { name: 'Name' }).fill('E2E Animals');
    await edit.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('“E2E Animals” saved')).toBeVisible();
    expect(await categoryNamed(andriyApi, 'E2E Animals')).toBeDefined();

    // The family's report has it once, with Andriy's money in it
    const report = await get<{
      groups: { categories: { name: string; amounts: { total: number | null } }[] }[];
    }>(page.request, `/api/reports/month?month=${month}&who=family`);
    const rows = report.groups
      .flatMap((group) => group.categories)
      .filter((category) => category.name.startsWith('E2E '));
    expect(rows.map((row) => [row.name, row.amounts.total])).toEqual([['E2E Animals', 450]]);
  } finally {
    await andriyApi.dispose();
  }
});

test('a category only one has stays theirs; Hide for me leaves the other’s', async ({
  page,
  isMobile,
}) => {
  // Through the API: once on the desktop is enough
  test.skip(isMobile, 'The API is the same on the phone');
  const andriyApi = await kovalenko(page);
  try {
    const daily = (await get<Overview>(page.request, '/api/categories')).groups.find(
      (group) => group.name === 'Daily living',
    );
    const added = await post<{ id: string }>(page.request, '/api/categories', {
      groupId: (daily as unknown as { id: string }).id,
      name: 'E2E Piano',
      place: null,
      forFamily: false,
    });
    expect(await categoryNamed(andriyApi, 'E2E Piano')).toBeUndefined();

    // Sharing it gives it to Andriy; making it Olena's again leaves him his copy, as his
    await post(page.request, `/api/categories/${added?.id ?? ''}/share`, {});
    expect((await categoryNamed(andriyApi, 'E2E Piano'))?.isFamily).toBe(true);
    await post(page.request, `/api/categories/${added?.id ?? ''}/make-mine`, {});
    expect((await categoryNamed(andriyApi, 'E2E Piano'))?.isFamily).toBe(false);

    // Hide for me: Olena's Food is hidden, Andriy's isn't
    const food = await categoryNamed(page.request, 'Food');
    const hidden = await page.request.delete(`/api/categories/${food?.id ?? ''}?forMe=true`, {
      headers: await antiforgery(page.request),
    });
    expect(hidden.ok()).toBe(true);
    const olenas = await get<Overview>(page.request, '/api/categories');
    const olenasFood = olenas.groups.flatMap((g) => g.categories).find((c) => c.name === 'Food');
    expect(olenasFood).toMatchObject({ isHidden: true, hiddenForMe: true });
    expect(await categoryNamed(andriyApi, 'Food')).toMatchObject({ isHidden: false });
  } finally {
    await andriyApi.dispose();
  }
});
