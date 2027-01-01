import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type Locator,
} from '@playwright/test';
import en from '../src/shared/i18n/locales/en.json' with { type: 'json' };
import { openAddForm } from './add.ts';
import { antiforgery, BASE_URL, newPerson, signUpThroughApi } from './auth.ts';

// Each run starts with a person of its own (taxes are personal); cleanup.teardown.ts deletes them
test.use({ storageState: { cookies: [], origins: [] } });

/** Kyiv's today and its month, as the API counts them. */
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date());
const month = today.slice(0, 7);
const year = Number(today.slice(0, 4));

/** The app writes thousands with no-break spaces: `20 000 ₴`. */
const money = (value: number) =>
  `${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')}\u00a0₴`;

/** ЄСВ a month, as the API's preset keeps it: the latest known year's sum holds after it. */
const esv = year <= 2026 ? 1_902 : 2_100;

/** "Oct–Dec 2026": the quarter of today. */
const quarterName = (() => {
  const first = Math.floor((Number(month.slice(5, 7)) - 1) / 3) * 3;
  const short = (m: number) => new Date(year, m, 1).toLocaleString('en-GB', { month: 'short' });
  return `${short(first)}–${short(first + 2)} ${String(year)}`;
})();

async function send(request: APIRequestContext, method: 'post' | 'put', url: string, data: object) {
  const response = await request[method](url, { headers: await antiforgery(request), data });
  expect(response.ok(), `${method} ${url}: ${String(response.status())}`).toBe(true);
  return response.status() === 204 ? null : ((await response.json()) as { id: string });
}

/** A person with a business account of 10 000 ₴ since the month's first day. */
async function personWithAccount(request: APIRequestContext, tag: string) {
  expect((await signUpThroughApi(request, newPerson(tag))).ok()).toBe(true);
  const account = await send(request, 'post', '/api/accounts', {
    name: 'FOP account',
    currency: 'UAH',
    source: 'Bank',
    sourceName: null,
    bankName: 'monobank',
    openingBalance: 10_000,
    openingDate: `${month}-01`,
    cardStyle: 'Solid',
  });
  return account?.id ?? '';
}

test('the Ukrainian preset fills in the taxes, a tax gets a due date, what is taxed is set, and all resets', async ({
  page,
}) => {
  await personWithAccount(page.request, 'taxes');
  await page.goto('/taxes');
  await expect(page.getByRole('heading', { level: 1, name: 'Taxes' })).toBeVisible();

  // No taxes yet: the preset is offered
  await expect(page.getByText('Ukraine, ФОП group 3')).toBeVisible();
  await page.getByRole('button', { name: 'Use these taxes' }).click();
  await expect(page.getByText('Taxes filled in: Ukraine, ФОП group 3')).toBeVisible();
  const single = page.getByRole('button', { name: /^Single tax 5% Quarterly/ });
  await expect(single).toBeVisible();
  await expect(page.getByRole('button', { name: /^Military levy 1% Quarterly/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^ЄСВ .*₴ Quarterly/ })).toBeVisible();

  // The single tax is due by the 19th of the month after next; moved to the next month's 25th
  await single.click();
  const dialog = page.getByRole('dialog', { name: 'Single tax' });
  await expect(dialog.getByRole('textbox', { name: 'Day' })).toHaveValue('19');
  await expect(dialog.getByRole('combobox', { name: 'Which month' })).toHaveValue('2');
  await dialog.getByRole('textbox', { name: 'Day' }).fill('25');
  await dialog.getByRole('combobox', { name: 'Which month' }).selectOption('of the next month');
  await expect(dialog.getByText(/^Every quarter: by 25 /)).toBeVisible();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Single tax saved')).toBeVisible();
  await single.click();
  await expect(
    page.getByRole('dialog', { name: 'Single tax' }).getByRole('textbox', { name: 'Day' }),
  ).toHaveValue('25');
  await expect(
    page.getByRole('dialog', { name: 'Single tax' }).getByRole('combobox', { name: 'Which month' }),
  ).toHaveValue('1');
  await page.getByRole('button', { name: 'Cancel' }).click();

  // What is taxed: the account, pressed and kept
  const account = page.getByRole('button', { name: 'FOP account UAH', exact: true });
  await expect(account).toHaveAttribute('aria-pressed', 'false');
  await account.click();
  await expect(account).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByRole('button', { name: 'FOP account UAH', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // The tax category is Taxes, made by the preset
  await expect(page.getByRole('combobox', { name: 'Category' })).toHaveValue('Taxes');

  // Start over: asked first, then back to the preset (the jar holds this month's ЄСВ, a sum with no income)
  await page.getByRole('button', { name: 'Reset tax settings' }).click();
  const question = page.getByRole('dialog', { name: 'Reset tax settings?' });
  await expect(question).toContainText(
    `The ${money(esv)} in the tax reserve stays on your account.`,
  );
  await question.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page.getByText('Tax settings reset. The tax reserve is empty.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Use these taxes' })).toBeVisible();
});

test('a tax of your own is added with no due date and deleted', async ({ page }) => {
  await personWithAccount(page.request, 'taxes-own');
  await page.goto('/taxes');
  await page.getByRole('button', { name: 'Add a tax of my own' }).click();
  const dialog = page.getByRole('dialog', { name: 'New tax' });
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText('Name the tax.')).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Income tax');
  await dialog.getByRole('textbox', { name: 'Percentage of taxed income' }).fill('18');
  await dialog.getByText('Every month', { exact: true }).click();
  await expect(dialog.getByRole('radio', { name: 'Every month' })).toBeChecked();
  await expect(dialog.getByText(/^Optional\. With a due date/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Income tax added')).toBeVisible();
  const row = page.getByRole('button', { name: /^Income tax 18% Monthly/ });
  await expect(row).toBeVisible();

  await row.click();
  await page
    .getByRole('dialog', { name: 'Income tax' })
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(page.getByText('Income tax deleted')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Use these taxes' })).toBeVisible();
});

/** Save: on the phone the app's keys have their own while they're up. */
const saveButton = (dialog: Locator, isMobile: boolean, desktopName: string) =>
  dialog.getByRole('button', {
    name: isMobile ? new RegExp(`^(${en.transactions.form.save}|${desktopName})$`) : desktopName,
    exact: !isMobile,
  });

/** Types the amount: on the app's own keys on the phone, into the display on the desktop. */
async function typeAmount(dialog: Locator, isMobile: boolean, amount: string) {
  if (!isMobile) {
    await dialog.getByLabel(en.transactions.form.amount, { exact: true }).fill(amount);
    return;
  }
  await dialog.getByLabel(en.transactions.form.amount, { exact: true }).click();
  const keys = dialog.getByRole('group', { name: en.transactions.form.keys });
  for (const key of amount) await keys.getByRole('button', { name: key, exact: true }).click();
}

test('an income shows its tax, the month sets the quarter part aside in the Taxes jar, and the jar pays it', async ({
  page,
  isMobile,
}) => {
  const account = await personWithAccount(page.request, 'taxes-money');
  await send(page.request, 'post', '/api/taxes/preset', {});
  await send(page.request, 'put', '/api/taxes/taxed', { accounts: [account], categories: [] });
  const total = await page.request.put('/api/budget/total', {
    headers: await antiforgery(page.request),
    data: { month, amount: 100_000 },
  });
  expect(total.status()).toBe(204);

  // A jar besides Taxes, so the Budget page shows the saved money
  await send(page.request, 'post', '/api/jars', {
    name: 'Car',
    icon: 'Car',
    color: 'Blue',
    currency: 'UAH',
    goal: null,
    by: null,
    note: null,
  });

  // An income into the taxed account: the form says what tax it brings
  await page.goto('/transactions');
  const dialog = await openAddForm(page, isMobile, 'Income');
  await typeAmount(dialog, isMobile, '10000');
  await expect(dialog.getByTestId('tax-hint')).toContainText(`Tax 6%: ${money(600)}`);
  await dialog.getByRole('radio', { name: 'Side income', exact: true }).click();
  await saveButton(dialog, isMobile, en.transactions.form.saveIncome).click();
  await expect(dialog).toBeHidden();

  // The month's taxes are the Taxes row: all quarterly, so set aside in the Taxes jar
  await page.goto('/budget');
  const row = page.getByTestId('budget-taxes');
  await expect(row).toContainText(`${money(600 + esv)} set aside`);
  await expect(row).toContainText(
    `6% of ${money(10_000)} + ЄСВ ${money(esv)}, into the tax reserve`,
  );
  // The slip names them on their own, and they aren't still to spend
  await expect(page.getByTestId('month-into-jars')).toHaveText(`${money(600 + esv)} to taxes`);

  // The taxes are no saved money, left of the budget or not (B-054)
  const saved = page.getByRole('region', { name: 'Saved money' });
  await expect(saved).toContainText(`${money(100_000 - 600 - esv)}left of the budgets`);
  await expect(saved).toContainText(`${money(10_000 - 600 - esv)}income minus expenses and taxes`);
  await expect(page.getByTestId('month-left')).toHaveText(money(100_000 - 600 - esv));
  await expect(saved).not.toContainText('in jars already');

  // The Taxes jar holds it, filled only by the app
  await page.goto('/jars');
  await expect(page.getByText('Filled by the app')).toBeVisible();
  await page
    .getByRole('button', { name: /^Taxes/ })
    .first()
    .click();
  const jar = page.getByRole('dialog', { name: 'Taxes' });
  const quarter = jar.getByRole('region', { name: quarterName });
  await expect(quarter).toContainText(money(600 + esv));

  // Pay taxes: the form opens filled in, paid from the reserve
  await jar.getByRole('button', { name: 'Pay taxes' }).click();
  const pay = page.getByRole('dialog', { name: en.transactions.add.Expense });
  await expect(pay.getByTestId('tax-pay')).toContainText(
    `From ${quarterName}: ${money(600 + esv)} in the tax reserve.`,
  );
  await expect(pay.getByRole('radio', { name: 'Tax reserve' })).toBeChecked();
  await expect(pay.getByRole('textbox', { name: en.transactions.form.note })).toHaveValue(
    `Taxes for ${quarterName}`,
  );
  await saveButton(pay, isMobile, en.transactions.form.saveExpense).click();
  await expect(pay).toBeHidden();

  // The quarter shows the payment, and the month's budget doesn't count it as spent
  await page
    .getByRole('button', { name: /^Taxes/ })
    .first()
    .click();
  await expect(
    page.getByRole('dialog', { name: 'Taxes' }).getByRole('region', { name: quarterName }),
  ).toContainText(`Paid ${money(600 + esv)} of ${money(600 + esv)}, ${money(0)} left.`);
});

test('reset empties the Taxes jar, and its money stays on the account in no month’s budget', async ({
  page,
}) => {
  const account = await personWithAccount(page.request, 'taxes-reset');
  await send(page.request, 'post', '/api/taxes/preset', {});
  await send(page.request, 'put', '/api/taxes/taxed', { accounts: [account], categories: [] });
  const categories = (await (await page.request.get('/api/categories')).json()) as {
    groups: { categories: { id: string; name: string }[] }[];
  };
  const sideIncome =
    categories.groups.flatMap((group) => group.categories).find((c) => c.name === 'Side income')
      ?.id ?? '';
  await send(page.request, 'post', '/api/transactions', {
    type: 'Income',
    date: today,
    note: null,
    accountId: account,
    categoryId: sideIncome,
    amount: 10_000,
  });

  // The Taxes jar holds the quarter's part of the 20 000 ₴ on the account
  await page.goto('/jars');
  await expect(page.getByTestId('jars-set-aside')).toHaveText(money(600 + esv));
  await expect(page.getByTestId('jars-free')).toHaveText(money(20_000 - 600 - esv));

  // Reset says what happens to it, and the jar lets it go
  await page.goto('/taxes');
  await page.getByRole('button', { name: 'Reset tax settings' }).click();
  const question = page.getByRole('dialog', { name: 'Reset tax settings?' });
  await expect(question).toContainText(
    `The ${money(600 + esv)} in the tax reserve stays on your account. No month’s budget gets it.`,
  );
  await question.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page.getByText('Tax settings reset. The tax reserve is empty.')).toBeVisible();

  await page.goto('/jars');
  await expect(page.getByTestId('jars-set-aside')).toHaveText(money(0));
  await expect(page.getByTestId('jars-free')).toHaveText(money(20_000));
});

test('the family’s Taxes row opens everyone’s taxes, and each changes their own (B-035)', async ({
  page,
}) => {
  await personWithAccount(page.request, 'taxes-family');
  await send(page.request, 'post', '/api/taxes/preset', {});
  await send(page.request, 'post', '/api/family', { name: 'E2E Kovalenko' });
  const link = await page.request.post('/api/family/invitations', {
    headers: await antiforgery(page.request),
    data: { note: 'E2E Andriy' },
  });
  const andriyApi = await playwrightRequest.newContext({ baseURL: BASE_URL });
  try {
    const andriy = { ...newPerson('taxes-member'), displayName: 'Andriy' };
    expect((await signUpThroughApi(andriyApi, andriy)).ok()).toBe(true);
    const { token } = (await link.json()) as { token: string };
    await send(andriyApi, 'post', '/api/family/join', { token });
    await send(andriyApi, 'post', '/api/taxes/preset', {});
  } finally {
    await andriyApi.dispose();
  }
  for (const url of ['/api/budget/total', '/api/budget/family/total'])
    expect(
      (
        await page.request.put(url, {
          headers: await antiforgery(page.request),
          data: { month, amount: 100_000 },
        })
      ).status(),
    ).toBe(204);

  await page.goto('/budget');
  await page.getByRole('button', { name: new RegExp(en.whose.lens) }).click();
  await page.getByRole('button', { name: /^.?.?Family/ }).click();
  const row = page.getByTestId('budget-taxes');
  await expect(row).toContainText(`${money(2 * esv)} set aside`);
  await row.click();

  // Both members' taxes, each with its parts
  const members = page.getByTestId('member-taxes');
  await expect(members).toHaveCount(2);
  for (const name of ['Olena', 'Andriy']) {
    const member = members.filter({ hasText: name });
    await expect(member).toContainText(`${name}${money(esv)}`);
    await expect(member).toContainText(`Single tax, 5% of ${money(0)}`);
    await expect(member).toContainText(`ЄСВ, a month${money(esv)}`);
  }

  // Your own opens in its place; what is saved there shows in the family's
  await page.getByRole('button', { name: en.taxes.month.changeMine }).click();
  const mine = page.getByRole('textbox', { name: en.taxes.month.expected });
  await mine.fill('10000');
  await page.getByRole('button', { name: en.taxes.month.save, exact: true }).click();
  await expect(mine).toBeHidden();
  await expect(row).toContainText(`${money(600 + 2 * esv)} set aside`);
  await row.click();
  await expect(members.filter({ hasText: 'Olena' })).toContainText(
    `Single tax, 5% of ${money(10_000)} expected`,
  );
});

test('a tax payment from a dollar account is compared with the tax reserve in hryvnias, also when changed (B-038, B-039)', async ({
  page,
  isMobile,
}) => {
  const account = await personWithAccount(page.request, 'taxes-dollars');
  await send(page.request, 'post', '/api/taxes/preset', {});
  await send(page.request, 'put', '/api/taxes/taxed', { accounts: [account], categories: [] });
  await send(page.request, 'post', '/api/accounts', {
    name: 'Dollars',
    currency: 'USD',
    source: 'Bank',
    sourceName: null,
    bankName: 'monobank',
    openingBalance: 1_000,
    openingDate: `${month}-01`,
    cardStyle: 'Solid',
  });
  const categories = (await (await page.request.get('/api/categories')).json()) as {
    groups: { categories: { id: string; name: string }[] }[];
  };
  await send(page.request, 'post', '/api/transactions', {
    type: 'Income',
    date: today,
    note: null,
    accountId: account,
    categoryId:
      categories.groups.flatMap((group) => group.categories).find((c) => c.name === 'Side income')
        ?.id ?? '',
    amount: 10_000,
  });
  // The NBU's dollar today, as the API has it (the real NBU locally, the stub in CI)
  const rates = (await (await page.request.get(`/api/rates?date=${today}`)).json()) as {
    rates: { currency: string; rate: number }[];
  };
  const dollar = rates.rates.find((rate) => rate.currency === 'USD')?.rate ?? NaN;
  const reserve = 600 + esv;
  const paid = Math.round(10 * dollar);

  await page.goto('/accounts');
  await page.getByRole('button', { name: 'Add a transaction from Dollars' }).click();
  const dialog = page.getByRole('dialog', { name: en.transactions.add.Expense });
  await typeAmount(dialog, isMobile, '10');
  await dialog.getByRole('button', { name: en.transactions.form.allCategories }).click();
  await page.getByLabel(en.transactions.form.searchCategories).fill('tax');
  await page
    .getByRole('dialog', { name: en.transactions.form.category })
    .getByRole('button', { name: 'Tax' })
    .click();
  const says = `${money(reserve)} in the tax reserve. ${money(reserve - paid)} stays`;
  await expect(dialog.getByTestId('tax-pay')).toContainText(says);
  await saveButton(dialog, isMobile, en.transactions.form.saveExpense).click();
  await expect(dialog).toBeHidden();

  // The Taxes jar has what the form said would stay
  await page.goto('/jars');
  await page
    .getByRole('button', { name: /^Taxes/ })
    .first()
    .click();
  await expect(
    page.getByRole('dialog', { name: 'Taxes' }).getByRole('region', { name: quarterName }),
  ).toContainText(`Paid ${money(paid)} of ${money(reserve)}, ${money(reserve - paid)} left.`);

  // Opened to be changed, it says the same as when it was added
  await page.goto('/transactions');
  await page
    .getByRole('region', { name: /^Today, / })
    .getByRole('button', { name: /Tax/ })
    .click();
  await expect(
    page.getByRole('dialog', { name: 'Edit expense' }).getByTestId('tax-pay'),
  ).toContainText(says);
});

test('the Taxes jar holds what a dollar income’s month sets aside, and it isn’t free to spend (B-050)', async ({
  page,
}) => {
  expect((await signUpThroughApi(page.request, newPerson('taxes-in-dollars'))).ok()).toBe(true);
  const dollars = await send(page.request, 'post', '/api/accounts', {
    name: 'FOP dollars',
    currency: 'USD',
    source: 'Cash',
    sourceName: null,
    bankName: null,
    openingBalance: 5_000,
    openingDate: `${month}-01`,
    cardStyle: 'Solid',
  });
  await send(page.request, 'post', '/api/taxes/preset', {});
  await send(page.request, 'put', '/api/taxes/taxed', { accounts: [dollars?.id], categories: [] });
  const categories = (await (await page.request.get('/api/categories')).json()) as {
    groups: { categories: { id: string; name: string }[] }[];
  };
  const salary =
    categories.groups.flatMap((group) => group.categories).find((c) => c.name === 'Salary')?.id ??
    '';
  await send(page.request, 'post', '/api/transactions', {
    type: 'Income',
    date: today,
    note: null,
    accountId: dollars?.id,
    categoryId: salary,
    amount: 1_000,
  });
  // The NBU's dollar today, as the API has it (the real NBU locally, the stub in CI)
  const rates = (await (await page.request.get(`/api/rates?date=${today}`)).json()) as {
    rates: { currency: string; rate: number }[];
  };
  const dollar = rates.rates.find((rate) => rate.currency === 'USD')?.rate ?? NaN;
  const jars = async () =>
    (await (await page.request.get('/api/jars')).json()) as {
      isTaxReserve: boolean;
      saved: number;
      places: { accountName: string; amount: number; accountAmount: number }[];
    }[];
  const reserve = (await jars()).find((jar) => jar.isTaxReserve)?.saved ?? 0;
  // 6% of the income in hryvnias and the month's ЄСВ, give or take the rounding of each tax
  expect(Math.abs(reserve - (1_000 * dollar * 0.06 + esv))).toBeLessThanOrEqual(2);

  await page.goto('/jars');
  await expect(page.getByTestId('jars-set-aside')).not.toHaveText(money(0));
  await page
    .getByRole('button', { name: /^Taxes/ })
    .first()
    .click();
  const jar = page.getByRole('dialog', { name: 'Taxes' });
  await expect(jar.getByText('Tax reserve').locator('..')).toContainText(money(reserve));
  await expect(jar.getByRole('region', { name: quarterName })).toContainText(money(reserve));
  await expect(jar.getByRole('listitem').filter({ hasText: 'FOP dollars' })).toContainText(
    money(reserve),
  );

  // On the account it is counted in dollars, so less of it is free
  const inDollars = Math.round(reserve / dollar);
  await page.goto('/accounts');
  await expect(
    page.getByText(`${money(6_000 - inDollars).replace(/^(.*)\u00a0₴$/, '$$$1')} free`),
  ).toBeVisible();

  // The same when only the category is taxed, not the account
  await send(page.request, 'put', '/api/taxes/taxed', { accounts: [], categories: [salary] });
  const byCategory = (await jars()).find((item) => item.isTaxReserve);
  expect(byCategory?.saved).toBe(reserve);
  expect(byCategory?.places.map((place) => [place.accountName, place.accountAmount])).toEqual([
    ['FOP dollars', inDollars],
  ]);

  // A hryvnia account with a small taxed income, marked as taxed too, doesn't take the money over (B-056)
  const card = await send(page.request, 'post', '/api/accounts', {
    name: 'Card',
    currency: 'UAH',
    source: 'Cash',
    sourceName: null,
    bankName: null,
    openingBalance: 100,
    openingDate: `${month}-01`,
    cardStyle: 'Solid',
  });
  await send(page.request, 'put', '/api/taxes/taxed', {
    accounts: [dollars?.id, card?.id],
    categories: [],
  });
  await send(page.request, 'post', '/api/transactions', {
    type: 'Income',
    date: today,
    note: null,
    accountId: card?.id,
    categoryId: salary,
    amount: 200,
  });
  const withCard = (await jars()).find((item) => item.isTaxReserve);
  expect(withCard?.places.map((place) => place.accountName)).toEqual(['FOP dollars']);
  await page.goto('/jars');
  const where = page.getByRole('region', { name: 'Where the jar money is' });
  await expect(where).toContainText('FOP dollars');
  await expect(where).not.toContainText('of jar money spent');
});
