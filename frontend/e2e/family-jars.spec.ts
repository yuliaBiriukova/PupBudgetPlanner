import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test';
import en from '../src/shared/i18n/locales/en.json' with { type: 'json' };
import { antiforgery, BASE_URL, newPerson, signUpThroughApi } from './auth.ts';

// F-037. Olena starts a family jar, Andriy joins her family and puts money in it from his own account; when he leaves,
// his part goes with him into a jar of his own. cleanup.teardown.ts deletes both people and the invite link.
test.use({ storageState: { cookies: [], origins: [] } });

/** Kyiv's today and its month, as the API counts them. */
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date());
const month = today.slice(0, 7);

/** The app writes thousands with no-break spaces: `20 000 ₴`. */
const money = (value: number) =>
  `${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')}\u00a0₴`;

async function send<T>(
  request: APIRequestContext,
  method: 'post' | 'put',
  url: string,
  data: object,
): Promise<T | null> {
  const response = await request[method](url, { headers: await antiforgery(request), data });
  expect(response.ok(), `${method} ${url}: ${String(response.status())}`).toBe(true);
  return response.status() === 204 ? null : ((await response.json()) as T);
}

/** A wallet of 50 000 ₴ since the month's first day. */
async function wallet(request: APIRequestContext) {
  const account = await send<{ id: string }>(request, 'post', '/api/accounts', {
    name: 'Wallet',
    currency: 'UAH',
    source: 'Cash',
    sourceName: null,
    bankName: null,
    openingBalance: 50_000,
    openingDate: `${month}-01`,
    cardStyle: 'Envelope',
  });
  return account?.id ?? '';
}

/** Olena (the page's person) starts a family and Andriy joins it with her link; each has a wallet. */
async function kovalenko(page: Page) {
  const olena = { ...newPerson('famjars-owner'), displayName: 'Olena' };
  expect((await signUpThroughApi(page.request, olena)).ok()).toBe(true);
  await wallet(page.request);
  await send(page.request, 'post', '/api/family', { name: 'E2E Kovalenko' });
  const link = await send<{ token: string }>(page.request, 'post', '/api/family/invitations', {
    note: 'E2E Andriy',
  });
  const andriyApi = await playwrightRequest.newContext({ baseURL: BASE_URL });
  const andriy = { ...newPerson('famjars-member'), displayName: 'Andriy' };
  expect((await signUpThroughApi(andriyApi, andriy)).ok()).toBe(true);
  await send(andriyApi, 'post', '/api/family/join', { token: link?.token });
  return { andriyApi, andriysWallet: await wallet(andriyApi) };
}

interface JarItem {
  id: string;
  name: string;
  saved: number;
  family: { people: { name: string; saved: number }[] } | null;
}

async function jarsOf(request: APIRequestContext) {
  return (await (await request.get('/api/jars')).json()) as JarItem[];
}

test('two people fill one family jar, each from their own account, and each keeps their part on leaving', async ({
  page,
}) => {
  const { andriyApi, andriysWallet } = await kovalenko(page);
  try {
    // Olena adds a jar for the family and puts 5 000 in it from her wallet
    await page.goto('/jars');
    await expect(page.getByRole('heading', { level: 1, name: 'Jars' })).toBeVisible();
    await page.getByRole('button', { name: 'New jar' }).first().click();
    let dialog = page.getByRole('dialog', { name: 'New jar' });
    await dialog.getByText('The family’s', { exact: true }).click();
    await expect(dialog.getByText('Andriy sees it too')).toBeVisible();
    await dialog.getByLabel('Name').fill('Sofa');
    await dialog.getByLabel('Goal (optional)').fill('20000');
    await dialog.getByRole('button', { name: 'Add jar' }).click();
    await expect(page.getByText('Sofa added for the family')).toBeVisible();

    await page.getByRole('button', { name: 'Put in Sofa' }).click();
    dialog = page.getByRole('dialog', { name: 'Put into Sofa' });
    await dialog.getByLabel('Amount', { exact: true }).fill('5000');
    await dialog.getByRole('button', { name: `Put in ${money(5_000)}` }).click();
    await expect(page.getByText(`${money(5_000)} put into Sofa`)).toBeVisible();

    // Andriy sees the family's jar and puts 3 000 in it from his own wallet
    const sofa = (await jarsOf(andriyApi)).find((jar) => jar.name === 'Sofa');
    expect(sofa?.family).not.toBeNull();
    await send(andriyApi, 'post', `/api/jars/${sofa?.id ?? ''}/moves`, {
      action: 'In',
      accountId: andriysWallet,
      amount: 3_000,
      toJarId: null,
    });

    // Olena's page: the jar holds both, says who else saves in it, and her own money stays hers
    await page.reload();
    const tile = page.getByTestId('jar-tile').filter({ hasText: 'Sofa' });
    await expect(tile).toContainText(money(8_000));
    await expect(tile).toContainText('With Andriy');
    await expect(page.getByTestId('jars-set-aside')).toHaveText(money(5_000));

    await tile.click();
    dialog = page.getByRole('dialog', { name: 'Sofa' });
    await expect(dialog.getByText('Saved together')).toBeVisible();
    await expect(dialog.getByRole('list').first()).toContainText(`You63%${money(5_000)}`);
    await expect(dialog.getByRole('list').first()).toContainText(`Andriy38%${money(3_000)}`);
    await expect(dialog.getByText('Wallet, Andriy’s')).toBeVisible();
    await dialog.getByRole('button', { name: /^History/ }).click();
    await expect(dialog.getByText('Andriy put in from Wallet')).toBeVisible();
    await expect(dialog.getByText('You put in from Wallet')).toBeVisible();
    await expect(dialog.getByText('You started the jar')).toBeVisible();
    await expect(dialog).toContainText(`You can take out only your ${money(5_000)}`);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // Andriy leaves keeping his part: a Sofa of his own with his 3 000; the family's holds Olena's 5 000
    await send(andriyApi, 'post', '/api/family/leave', { newOwnerId: null, keepJarParts: true });
    const andriys = (await jarsOf(andriyApi)).find((jar) => jar.name === 'Sofa');
    expect(andriys).toMatchObject({ saved: 3_000, family: null });
    await page.reload();
    await expect(tile).toContainText(money(5_000));
    await expect(tile).not.toContainText('With Andriy');
  } finally {
    await andriyApi.dispose();
  }
});

test('the family’s month counts the money put into its jars, and its saved money goes into them (I-043)', async ({
  page,
}) => {
  const { andriyApi, andriysWallet } = await kovalenko(page);
  try {
    // The family's month of 20 000, and a family jar
    await send(page.request, 'post', '/api/budget/family/start', {
      month,
      copyLast: false,
      total: 20_000,
    });
    const sofa = await send<{ id: string }>(page.request, 'post', '/api/jars', {
      name: 'Sofa',
      icon: 'Home',
      color: 'Blue',
      currency: 'UAH',
      goal: 40_000,
      by: null,
      note: null,
      forFamily: true,
    });
    // Andriy puts 3 000 into it by hand: the family's month's jar money, not his own month's
    await send(andriyApi, 'post', `/api/jars/${sofa?.id ?? ''}/moves`, {
      action: 'In',
      accountId: andriysWallet,
      amount: 3_000,
      toJarId: null,
    });

    // Andriy's salary of 9 000 is the family's income too (B-033)
    const categories = (await (await andriyApi.get('/api/categories')).json()) as {
      groups: { categories: { id: string; name: string }[] }[];
    };
    await send(andriyApi, 'post', '/api/transactions', {
      type: 'Income',
      date: today,
      note: null,
      accountId: andriysWallet,
      categoryId: categories.groups
        .flatMap((group) => group.categories)
        .find((category) => category.name === 'Salary')?.id,
      amount: 9_000,
    });

    // Olena looks at the family's money: 17 000 left, 3 000 of it into jars, 9 000 came in
    await page.goto('/budget');
    await page.getByRole('button', { name: new RegExp(en.whose.lens) }).click();
    await page.getByRole('button', { name: /^.?.?Family/ }).click();
    const left = page.getByTestId('month-left');
    await expect(left).toHaveText(money(17_000));
    await expect(page.getByTestId('month-into-jars')).toHaveText(`${money(3_000)} into jars`);
    await expect(page.getByTestId('month-income')).toHaveText(
      `Income so far: ${money(9_000)} of ${money(20_000)}`,
    );

    // The family's saved money both ways: what's left of its budget, and income − expenses (B-033); 5 000 of it into
    // the Sofa
    const saved = page.getByRole('region', { name: 'Saved money' });
    await expect(saved).toContainText(`${money(20_000)}left of the budgets`);
    await expect(saved).toContainText(`${money(9_000)}income minus expenses`);
    await expect(saved).toContainText(`${money(3_000)} of it is in jars already.`);
    await saved.getByRole('button', { name: 'Put into jars' }).click();
    const dialog = page.getByRole('dialog', { name: /saved money into jars$/ });
    await dialog.getByLabel('Into Sofa', { exact: true }).fill('5000');
    await dialog.getByRole('button', { name: `Put ${money(5_000)} into jars` }).click();
    await expect(
      page.getByText(`${money(5_000)} put into jars, ${money(12_000)} stays free`),
    ).toBeVisible();
    await expect(left).toHaveText(money(12_000));
    await expect(page.getByTestId('month-into-jars')).toHaveText(`${money(8_000)} into jars`);

    // Neither counts in Olena's or Andriy's own month
    for (const request of [page.request, andriyApi]) {
      const own = (await (await request.get(`/api/budget?month=${month}`)).json()) as {
        saved: { intoJars: number };
      };
      expect(own.saved.intoJars).toBe(0);
    }
  } finally {
    await andriyApi.dispose();
  }
});

test('earlier money put into a family jar is left out of the family’s month, by whoever put it in (B-045)', async ({
  page,
}) => {
  const { andriyApi, andriysWallet } = await kovalenko(page);
  try {
    await send(page.request, 'post', '/api/budget/family/start', {
      month,
      copyLast: false,
      total: 20_000,
    });
    const sofa = await send<{ id: string }>(page.request, 'post', '/api/jars', {
      name: 'Sofa',
      icon: 'Home',
      color: 'Blue',
      currency: 'UAH',
      goal: 40_000,
      by: null,
      note: null,
      forFamily: true,
    });
    const jar = await send<{ history: { id: string }[] }>(
      andriyApi,
      'post',
      `/api/jars/${sofa?.id ?? ''}/moves`,
      { action: 'In', accountId: andriysWallet, amount: 30_000, toJarId: null },
    );
    const intoJars = async () =>
      (
        (await (await page.request.get(`/api/budget/family?month=${month}`)).json()) as {
          month: { saved: { intoJars: number } };
        }
      ).month.saved.intoJars;
    expect(await intoJars()).toBe(30_000);

    // Olena can't change Andriy's money; he can
    const line = `/api/jars/${sofa?.id ?? ''}/moves/${jar?.history[0]?.id ?? ''}`;
    const refused = await page.request.put(line, {
      headers: await antiforgery(page.request),
      data: { notCounted: true },
    });
    expect(refused.status()).toBe(404);
    expect(await intoJars()).toBe(30_000);
    await send(andriyApi, 'put', line, { notCounted: true });
    expect(await intoJars()).toBe(0);
  } finally {
    await andriyApi.dispose();
  }
});

test('each person in the family has their own order of the jars, the family’s among them', async ({
  page,
}) => {
  const { andriyApi } = await kovalenko(page);
  try {
    const add = async (request: APIRequestContext, name: string, forFamily: boolean) => {
      const jar = await send<JarItem>(request, 'post', '/api/jars', {
        name,
        icon: 'Car',
        color: 'Blue',
        currency: 'UAH',
        goal: null,
        by: null,
        note: null,
        forFamily,
      });
      return jar?.id ?? '';
    };
    const names = async (request: APIRequestContext) =>
      (await jarsOf(request)).map((jar) => jar.name);
    const car = await add(page.request, 'Car', false);
    const bike = await add(andriyApi, 'Bike', false);
    const sofa = await add(page.request, 'Sofa', true);

    // Olena's new jar is at the end of hers; Andriy hasn't moved a jar, so the family's is first
    expect(await names(page.request)).toEqual(['Car', 'Sofa']);
    expect(await names(andriyApi)).toEqual(['Sofa', 'Bike']);

    // Andriy moves his; Olena's jar in his list changes nothing
    await send(andriyApi, 'put', '/api/jars/order', { jarIds: [bike, car, sofa] });
    expect(await names(andriyApi)).toEqual(['Bike', 'Sofa']);
    expect(await names(page.request)).toEqual(['Car', 'Sofa']);

    // The next family jar is at the end for both
    await add(page.request, 'Trip', true);
    expect(await names(andriyApi)).toEqual(['Bike', 'Sofa', 'Trip']);
    expect(await names(page.request)).toEqual(['Car', 'Sofa', 'Trip']);
  } finally {
    await andriyApi.dispose();
  }
});
