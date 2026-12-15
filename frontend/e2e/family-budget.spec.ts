import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test';
import dayjs from 'dayjs';
import en from '../src/shared/i18n/locales/en.json' with { type: 'json' };
import { openAddForm } from './add.ts';
import { antiforgery, BASE_URL, newPerson, signUpThroughApi } from './auth.ts';

// F-036. Olena starts a family and Andriy joins it; they plan the family's month and both spend in it
test.use({ storageState: { cookies: [], origins: [] } });

/** Kyiv's today and its month, as the API counts them. */
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date());
const month = today.slice(0, 7);
const monthName = dayjs(`${month}-01`).format('MMMM');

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
  expect(response.ok(), `${url}: ${String(response.status())}`).toBe(true);
  return response.status() === 204 ? null : ((await response.json()) as T);
}

interface Overview {
  groups: { id: string; name: string; categories: { id: string; name: string }[] }[];
}

/** A person's Daily living and its Food, the family's from the default sets. */
async function dailyLiving(request: APIRequestContext) {
  const overview = (await (await request.get('/api/categories')).json()) as Overview;
  const group = overview.groups.find((g) => g.name === 'Daily living');
  return {
    group: group?.id ?? '',
    food: group?.categories.find((c) => c.name === 'Food')?.id ?? '',
  };
}

/** A wallet, and an expense on Food from it. */
async function spendOnFood(request: APIRequestContext, amount: number) {
  const wallet = await send<{ id: string }>(request, 'post', '/api/accounts', {
    name: 'Wallet',
    currency: 'UAH',
    source: 'Cash',
    sourceName: null,
    bankName: null,
    openingBalance: 10_000,
    openingDate: `${month}-01`,
    cardStyle: 'Envelope',
  });
  await send(request, 'post', '/api/transactions', {
    type: 'Expense',
    date: today,
    accountId: wallet?.id,
    categoryId: (await dailyLiving(request)).food,
    amount,
  });
}

/** Olena (the page's person) starts a family and Andriy joins it with her link. Returns Andriy's API. */
async function kovalenko(page: Page) {
  const olena = { ...newPerson('fambudget-owner'), displayName: 'Olena' };
  expect((await signUpThroughApi(page.request, olena)).ok()).toBe(true);
  await send(page.request, 'post', '/api/family', { name: 'E2E Kovalenko' });
  const link = await send<{ token: string }>(page.request, 'post', '/api/family/invitations', {
    note: 'E2E Andriy',
  });
  const andriyApi = await playwrightRequest.newContext({ baseURL: BASE_URL });
  const andriy = { ...newPerson('fambudget-member'), displayName: 'Andriy' };
  expect((await signUpThroughApi(andriyApi, andriy)).ok()).toBe(true);
  await send(andriyApi, 'post', '/api/family/join', { token: link?.token });
  return andriyApi;
}

/** Picks whose money in the shell's lens: the sidebar's row, or the phone's pill and its sheet. */
async function pickWhose(page: Page, name: RegExp) {
  await page.getByRole('button', { name: new RegExp(en.whose.lens) }).click();
  await page.getByRole('button', { name }).click();
}

test('one plans the family’s month, both spend in it, and both see what is left', async ({
  page,
  isMobile,
  browser,
}) => {
  const andriyApi = await kovalenko(page);
  try {
    // Olena looks at the family's money: its month isn't planned yet, and she starts it empty
    await page.goto('/budget');
    await pickWhose(page, /^.?.?Family/);
    await expect(
      page.getByRole('heading', { name: `The family’s ${monthName} has no budget yet` }),
    ).toBeVisible();
    await page.getByRole('button', { name: en.budget.empty.startEmpty }).click();
    // Starting empty asks first for what the family expects to earn together (I-044)
    const plan = page.getByRole('dialog', { name: `Plan the family’s ${monthName}` });
    await expect(plan).toContainText(en.budget.dialog.totalHint_family);
    await plan.getByLabel(en.budget.dialog.totalLabel).fill('20000');
    await plan.getByRole('button', { name: `Start ${monthName}` }).click();
    await expect(plan).toBeHidden();
    await expect(page.getByTestId('family-budget-band')).toContainText(en.budget.family.anyone);

    // She plans it (as the budget dialogs do): 20 000 expected, Daily living 10 000, Food 3 000
    const olenas = await dailyLiving(page.request);
    for (const [url, amount] of [
      [`/api/budget/family/groups/${olenas.group}`, 10_000],
      [`/api/budget/family/categories/${olenas.food}`, 3_000],
    ] as const)
      await send(page.request, 'put', url, { month, amount });

    // Andriy keeps a Food budget of his own too, in his own month (planned with its budget, I-044); both spend on Food
    const andriys = await dailyLiving(andriyApi);
    await send(andriyApi, 'put', '/api/budget/total', { month, amount: 15_000 });
    await send(andriyApi, 'put', `/api/budget/categories/${andriys.food}`, {
      month,
      amount: 2_000,
    });
    await spendOnFood(page.request, 400);
    await spendOnFood(andriyApi, 600);

    // Olena's page counts both: the family's left, and who spent it
    await page.reload();
    await expect(page.getByTestId('family-budget-band')).toBeVisible();
    await expect(page.getByTestId('month-left')).toHaveText(money(19_000));
    const food = page
      .getByRole('region', { name: 'Daily living' })
      .getByTestId('budget-row')
      .filter({ hasText: 'Food' });
    await expect(food).toContainText(`${money(2_000)} left`);
    const whoSpent = page.getByRole('region', { name: en.budget.family.whoSpent });
    await expect(whoSpent).toContainText(`${en.budget.family.you}${money(400)}`);
    await expect(whoSpent).toContainText(`Andriy${money(600)}`);

    // Andriy's quick-add form shows his own Food and the family's, and what this expense leaves of each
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
      const amount = add.getByLabel(form.amount, { exact: true });
      if (isMobile) {
        await amount.click();
        const keys = add.getByRole('group', { name: form.keys });
        for (const key of '500') await keys.getByRole('button', { name: key, exact: true }).click();
      } else {
        await amount.fill('500');
      }
      await add.getByRole('button', { name: form.allCategories }).click();
      await andriy.getByLabel(form.searchCategories).fill('food');
      await andriy
        .getByRole('dialog', { name: form.category })
        .getByRole('button', { name: 'Food' })
        .click();
      await expect(add.getByRole('radio', { name: 'Food' })).toBeChecked();
      await expect(add.getByTestId('amount-left')).toHaveText(
        `Food, yours: ${money(1_400)} left, ${money(900)} left after this` +
          `Food for the family: ${money(2_000)} left, ${money(1_500)} left after this`,
      );
    } finally {
      await andriyBrowser.close();
    }
  } finally {
    await andriyApi.dispose();
  }
});

test('the family’s month lists what both spent without a budget in Spent outside the plan (I-046)', async ({
  page,
}) => {
  const andriyApi = await kovalenko(page);
  try {
    // The family's month with its budget and nothing planned in any group (the owner's case); both spend on Food
    await send(page.request, 'post', '/api/budget/family/start', {
      month,
      copyLast: false,
      total: 20_000,
      currency: 'UAH',
    });
    await spendOnFood(page.request, 400);
    await spendOnFood(andriyApi, 600);

    await page.goto('/budget');
    await pickWhose(page, /^.?.?Family/);
    await expect(page.getByTestId('family-budget-band')).toContainText(en.budget.family.anyone);
    // The plan's block says it is the plan, and with no group planned a line instead of an empty bar
    const plan = page.getByRole('region', { name: `How the ${money(20_000)} is planned` });
    await expect(plan).toContainText(en.budget.split.none);
    await expect(plan.getByTestId('plan-split')).toHaveCount(0);
    // The family's free money (I-051): its budget less the 1 000 both spent without a budget
    await expect(page.getByTestId('month-free')).toContainText(`Free ${money(19_000)}`);
    // The family's spending without a budget, both people's, under it
    const outside = page.getByRole('region', { name: en.budget.outside.title });
    await expect(outside).toContainText(`${money(1_000)} in categories without a budget`);
    await expect(outside.getByRole('button', { name: /^Food/ })).toContainText(money(1_000));
    // Its row opens New budget in the family's plan with Food picked
    await outside.getByRole('button', { name: /^Food/ }).click();
    const dialog = page.getByRole('dialog', { name: 'New budget in Daily living' });
    await expect(dialog.getByRole('radio', { name: 'Food' })).toBeChecked();
  } finally {
    await andriyApi.dispose();
  }
});

test('anyone in the family deletes the family’s month, and everyone sees it not planned (I-045)', async ({
  page,
  isMobile,
  browser,
}) => {
  const andriyApi = await kovalenko(page);
  const outsiderApi = await playwrightRequest.newContext({ baseURL: BASE_URL });
  try {
    // Olena, the family's owner, plans the family's month: its budget and Food; she spends on Food
    await send(page.request, 'post', '/api/budget/family/start', {
      month,
      copyLast: false,
      total: 20_000,
      currency: 'UAH',
    });
    const olenas = await dailyLiving(page.request);
    await send(page.request, 'put', `/api/budget/family/categories/${olenas.food}`, {
      month,
      amount: 3_000,
    });
    await spendOnFood(page.request, 400);

    // Someone outside the family can't delete it
    expect((await signUpThroughApi(outsiderApi, newPerson('fambudget-outsider'))).ok()).toBe(true);
    const refused = await outsiderApi.delete(`/api/budget/family?month=${month}`, {
      headers: await antiforgery(outsiderApi),
    });
    expect(refused.status()).toBe(404);

    // Andriy, a member and not the owner, deletes it on his Budget page after the dialog says it goes for everyone
    const andriyBrowser = await browser.newContext({
      baseURL: BASE_URL,
      storageState: await andriyApi.storageState(),
      viewport: page.viewportSize(),
      isMobile,
      hasTouch: isMobile,
    });
    try {
      const andriy = await andriyBrowser.newPage();
      await andriy.goto('/budget');
      await pickWhose(andriy, /^.?.?Family/);
      await expect(andriy.getByTestId('family-budget-band')).toContainText(en.budget.family.anyone);
      await andriy.getByRole('button', { name: `Delete ${monthName}’s plan` }).click();
      const dialog = andriy.getByRole('dialog', { name: `Delete ${monthName}’s family plan?` });
      await expect(dialog).toContainText('for everyone in the family');
      await dialog.getByRole('button', { name: en.budget.deletePlan.confirm }).click();
      await expect(andriy.getByText(`The family’s ${monthName} plan is deleted.`)).toBeVisible();
      await expect(
        andriy.getByRole('heading', { name: `The family’s ${monthName} has no budget yet` }),
      ).toBeVisible();
    } finally {
      await andriyBrowser.close();
    }

    // Olena sees the family's month not planned, offered to start again; her spending stays
    await page.goto('/budget');
    await pickWhose(page, /^.?.?Family/);
    await expect(
      page.getByRole('heading', { name: `The family’s ${monthName} has no budget yet` }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: en.budget.empty.startEmpty })).toBeVisible();
    const transactions = (await (
      await page.request.get(`/api/transactions?from=${month}-01&to=${today}`)
    ).json()) as { items: unknown[] };
    expect(transactions.items).toHaveLength(1);
  } finally {
    await outsiderApi.dispose();
    await andriyApi.dispose();
  }
});

test('money taken out of a jar to spend, and an income added, raise both months, the person’s own and the family’s (I-053)', async ({
  page,
  isMobile,
}) => {
  const andriyApi = await kovalenko(page);
  try {
    // Both months planned: Olena's own at 20 000, the family's at 30 000
    await send(page.request, 'put', '/api/budget/total', { month, amount: 20_000 });
    await send(page.request, 'post', '/api/budget/family/start', {
      month,
      copyLast: false,
      total: 30_000,
      currency: 'UAH',
    });
    const wallet = await send<{ id: string }>(page.request, 'post', '/api/accounts', {
      name: 'Wallet',
      currency: 'UAH',
      source: 'Cash',
      sourceName: null,
      bankName: null,
      openingBalance: 50_000,
      openingDate: `${month}-01`,
      cardStyle: 'Envelope',
    });
    // Her own jar, not the family's
    const jar = await send<{ id: string }>(page.request, 'post', '/api/jars', {
      name: 'Car service',
      icon: 'Car',
      color: 'Blue',
      currency: 'UAH',
      goal: null,
      by: null,
      note: null,
    });
    await send(page.request, 'post', `/api/jars/${jar?.id ?? ''}/moves`, {
      action: 'In',
      accountId: wallet?.id,
      amount: 5_000,
      toJarId: null,
    });

    // The box names both budgets and what each becomes
    await page.goto('/jars');
    await page.getByTestId('jar-tile').filter({ hasText: 'Car service' }).click();
    const window = page.getByRole('dialog', { name: 'Car service' });
    await window.getByRole('button', { name: 'Take out' }).click();
    const out = page.getByRole('dialog', { name: 'Take out of Car service' });
    await out.getByLabel('Amount', { exact: true }).fill('900');
    const box = out.getByRole('checkbox', { name: new RegExp(`^Add to ${monthName}’s budgets`) });
    await expect(out.getByTestId('raise-mine')).toHaveText(
      `Yours (${money(20_000)} → ${money(20_900)})`,
    );
    await expect(out.getByTestId('raise-family')).toHaveText(
      `The family’s (${money(30_000)} → ${money(30_900)})`,
    );
    await box.check();
    await out.getByRole('button', { name: `Take out ${money(900)}` }).click();
    await expect(page.getByText(`${money(900)} taken out of Car service`)).toBeVisible();

    // An income added to the budget raises both too: no Mine / Family to pick (the owner's review, 2026-12-14)
    await page.goto('/transactions');
    const income = await openAddForm(page, isMobile, 'Income');
    if (isMobile) {
      await income.getByLabel(en.transactions.form.amount, { exact: true }).click();
      const keys = income.getByRole('group', { name: en.transactions.form.keys });
      for (const key of '1500') await keys.getByRole('button', { name: key, exact: true }).click();
    } else await income.getByLabel(en.transactions.form.amount, { exact: true }).fill('1500');
    await expect(income.getByTestId('raise-mine')).toHaveText(
      `Yours (${money(20_900)} → ${money(22_400)})`,
    );
    await expect(income.getByTestId('raise-family')).toHaveText(
      `The family’s (${money(30_900)} → ${money(32_400)})`,
    );
    await income
      .getByRole('checkbox', { name: new RegExp(`^Add to ${monthName}’s budgets`) })
      .check();
    await expect(income.getByRole('radio', { name: 'Family' })).toHaveCount(0);
    await income.getByRole('radio', { name: 'Salary' }).click();
    await income
      .getByRole('button', {
        name: isMobile
          ? new RegExp(`^(${en.transactions.form.save}|${en.transactions.form.saveIncome})$`)
          : en.transactions.form.saveIncome,
        exact: !isMobile,
      })
      .click();
    await expect(page.getByText('Income saved.')).toBeVisible();

    // Both months are raised by both; Andriy sees whose jar it came from, not its name
    type Added = { amount: number; jar?: string | null; fromJar: boolean }[];
    const own = (await (await page.request.get(`/api/budget?month=${month}`)).json()) as {
      total: number;
      added: Added;
    };
    expect(own.total).toBe(22_400);
    const family = async (api: APIRequestContext) =>
      (
        (await (await api.get(`/api/budget/family?month=${month}`)).json()) as {
          month: { total: number; added: Added };
        }
      ).month;
    const theirs = await family(page.request);
    expect(theirs.total).toBe(32_400);
    expect(theirs.added).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ amount: 900, jar: 'Car service', fromJar: true }),
        expect.objectContaining({ amount: 1_500, fromJar: false }),
      ]),
    );
    const andriys = await family(andriyApi);
    expect(andriys.total).toBe(32_400);
    expect(andriys.added).toEqual(
      expect.arrayContaining([expect.objectContaining({ amount: 900, jar: null, fromJar: true })]),
    );

    // Deleting her own month's plan takes the raises off it only: the family's stay
    const deleted = await page.request.delete(`/api/budget?month=${month}`, {
      headers: await antiforgery(page.request),
    });
    expect(deleted.ok()).toBe(true);
    expect((await family(page.request)).total).toBe(32_400);
  } finally {
    await andriyApi.dispose();
  }
});
