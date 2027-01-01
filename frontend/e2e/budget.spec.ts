import { expect, test, type APIRequestContext, type Locator } from '@playwright/test';
import dayjs from 'dayjs';
import en from '../src/shared/i18n/locales/en.json' with { type: 'json' };
import { openAddForm } from './add.ts';
import { antiforgery, newPerson, signUpThroughApi } from './auth.ts';

// Each run starts with a person of its own (budgets are personal); cleanup.teardown.ts deletes them
test.use({ storageState: { cookies: [], origins: [] } });

const form = en.transactions.form;

/** Kyiv's today and its month, as the API counts them; last month, which this one starts from. */
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date());
const month = today.slice(0, 7);
const lastMonth = dayjs(`${month}-01`).subtract(1, 'month').format('YYYY-MM');
const monthName = dayjs(`${month}-01`).format('MMMM');
const lastName = dayjs(`${lastMonth}-01`).format('MMMM');

const NO_BREAK = String.fromCharCode(160);

/** The app writes thousands with no-break spaces: `20 000 ₴`. */
const money = (value: number) =>
  `${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')}\u00a0₴`;

async function send(request: APIRequestContext, method: 'post' | 'put', url: string, data: object) {
  return request[method](url, { headers: await antiforgery(request), data });
}

/** A person with a wallet, and last month planned: 20 000 in total, Daily living 10 000, Eating out 3 000. */
async function plannedLastMonth(request: APIRequestContext, tag: string) {
  expect((await signUpThroughApi(request, newPerson(tag))).ok()).toBe(true);
  const wallet = await send(request, 'post', '/api/accounts', {
    name: 'Wallet',
    currency: 'UAH',
    source: 'Cash',
    sourceName: null,
    bankName: null,
    openingBalance: 50_000,
    openingDate: `${lastMonth}-01`,
    cardStyle: 'Envelope',
  });
  expect(wallet.ok()).toBe(true);
  const categories = (await (await request.get('/api/categories')).json()) as {
    groups: { id: string; name: string; categories: { id: string; name: string }[] }[];
  };
  const group = (name: string) => categories.groups.find((g) => g.name === name)?.id ?? '';
  const category = (groupName: string, name: string) =>
    categories.groups.find((g) => g.name === groupName)?.categories.find((c) => c.name === name)
      ?.id ?? '';
  const ids = {
    wallet: ((await wallet.json()) as { id: string }).id,
    dailyLiving: group('Daily living'),
    eatingOut: category('Daily living', 'Eating out'),
    food: category('Daily living', 'Food'),
    phone: category('Subscriptions', 'Phone'),
    // An income category, for the month's income against its budget (I-044)
    salary:
      categories.groups.flatMap((g) => g.categories).find((c) => c.name === 'Salary')?.id ?? '',
  };
  for (const [url, amount] of [
    ['/api/budget/total', 20_000],
    [`/api/budget/groups/${ids.dailyLiving}`, 10_000],
    [`/api/budget/categories/${ids.eatingOut}`, 3_000],
  ] as const)
    expect((await send(request, 'put', url, { month: lastMonth, amount })).status()).toBe(204);
  return ids;
}

/** This month planned with Eating out only, and spending in 14 categories without a budget: a long list on both pages. */
async function longLists(request: APIRequestContext, tag: string) {
  const ids = await plannedLastMonth(request, tag);
  const categories = (await (await request.get('/api/categories')).json()) as {
    groups: { kind: string; categories: { id: string }[] }[];
  };
  expect(
    (
      await send(request, 'post', '/api/budget/start', {
        month,
        copyLast: false,
        total: 50_000,
      })
    ).status(),
  ).toBe(204);
  expect(
    (
      await send(request, 'put', `/api/budget/categories/${ids.eatingOut}`, {
        month,
        amount: 3_000,
      })
    ).status(),
  ).toBe(204);
  const spent = categories.groups
    .filter((g) => g.kind === 'Expense')
    .flatMap((g) => g.categories.map((c) => c.id))
    .filter((id) => id !== ids.eatingOut)
    .slice(0, 14);
  for (const [index, categoryId] of spent.entries()) {
    const saved = await send(request, 'post', '/api/transactions', {
      type: 'Expense',
      date: today,
      note: null,
      accountId: ids.wallet,
      categoryId,
      amount: 100 * (index + 1),
    });
    expect(saved.ok()).toBe(true);
  }
}

/** Types the amount: on the app's own keys on the phone, into the display on the desktop. */
async function typeAmount(dialog: Locator, isMobile: boolean, amount: string) {
  if (!isMobile) {
    await dialog.getByLabel(form.amount, { exact: true }).fill(amount);
    return;
  }
  await dialog.getByLabel(form.amount, { exact: true }).click();
  const keys = dialog.getByRole('group', { name: form.keys });
  for (const key of amount) await keys.getByRole('button', { name: key, exact: true }).click();
}

test('a month starts from the last, and what an expense leaves shows in the form, on Budget and on Transactions', async ({
  page,
  isMobile,
}) => {
  await plannedLastMonth(page.request, 'budget');

  // This month isn't planned: the banner over Transactions starts it from last month's plan
  await page.goto('/transactions');
  const banner = page.getByRole('status').filter({ hasText: `${monthName} has no budget yet.` });
  await expect(banner).toBeVisible();
  await banner.getByRole('button', { name: `Start from ${lastName}` }).click();
  await expect(page).toHaveURL(/\/budget$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(monthName);
  await expect(page.getByTestId('month-left')).toHaveText(money(20_000));
  const daily = page.getByRole('region', { name: 'Daily living' });
  await expect(daily.getByRole('button', { name: /^Daily living/ })).toContainText(
    `${money(10_000)} left`,
  );
  const eatingOut = daily.getByTestId('budget-row').filter({ hasText: 'Eating out' });
  await expect(eatingOut).toContainText(`${money(3_000)} left`);

  // The quick-add form: a category without its own budget shows its group's left under the amount
  let dialog = await openAddForm(page, isMobile);
  await typeAmount(dialog, isMobile, '500');
  const pick = async (search: string, name: string) => {
    await dialog.getByRole('button', { name: form.allCategories }).click();
    await page.getByLabel(form.searchCategories).fill(search);
    await page.getByRole('dialog', { name: form.category }).getByRole('button', { name }).click();
    await expect(dialog.getByRole('radio', { name })).toBeChecked();
  };
  await pick('clothing', 'Clothing');
  const line = dialog.getByTestId('amount-left');
  await expect(line).toHaveText(
    `In Daily living: ${money(10_000)} left, ${money(9_500)} left after this`,
  );
  // Its own budget's, and what it leaves after this one
  await pick('eating', 'Eating out');
  await expect(line).toHaveText(
    `Eating out: ${money(3_000)} left, ${money(2_500)} left after this`,
  );
  await dialog
    .getByRole('button', {
      name: isMobile ? new RegExp(`^(${form.save}|${form.saveExpense})$`) : form.saveExpense,
      exact: !isMobile,
    })
    .click();
  await expect(page.getByText('Expense saved. Wallet:')).toBeVisible();

  // Left is lower on the Budget page
  await expect(eatingOut).toContainText(`${money(2_500)} left`);
  await expect(eatingOut).toContainText(`${money(500)} of ${money(3_000)}`);
  await expect(page.getByTestId('month-left')).toHaveText(money(19_500));

  // A budget that doesn't fit its group warns as it is typed, and could still be saved (I-050)
  await eatingOut.click();
  dialog = page.getByRole('dialog', { name: 'Eating out' });
  const field = dialog.getByLabel(`Budget for ${monthName}`);
  await expect(field).toHaveValue('3 000');
  await field.fill('12000');
  await expect(dialog.getByRole('status')).toHaveText(
    `This makes Daily living ${money(2_000)} over budget.`,
  );
  await field.fill('4000');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(eatingOut).toContainText(`${money(3_500)} left`);

  // On Transactions: the month's left and the categories closest to running out, linking to Budget
  await page.goto('/transactions');
  const summary = page.getByTestId('budget-summary');
  await expect(summary).toContainText(`${money(19_500)} left`);
  await expect(summary).toContainText('Eating out');
  // Planned now: no banner
  await expect(page.getByText(`${monthName} has no budget yet.`)).toHaveCount(0);
  await summary.click();
  await expect(page).toHaveURL(/\/budget$/);
  await expect(page.getByTestId('month-left')).toHaveText(money(19_500));
});

test('a budget can be removed, a new one added in a group, and a past month opened', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The same page on the phone; the flow above runs on both');
  const ids = await plannedLastMonth(page.request, 'budget-edit');
  await page.goto('/budget');

  // Never planned this month: start it empty, which asks first for what you expect to earn (I-044)
  await expect(page.getByRole('heading', { name: `${monthName} has no budget yet` })).toBeVisible();
  await expect(
    page.getByText(`the same budget (${money(20_000)}), groups and categories`),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Start empty' }).click();
  let dialog = page.getByRole('dialog', { name: `Plan ${monthName}` });
  await dialog.getByRole('button', { name: `Start ${monthName}` }).click();
  await expect(dialog.getByText('Enter what you expect to earn this month.')).toBeVisible();
  await dialog.getByLabel('Month’s budget').fill('15000');
  await dialog.getByRole('button', { name: `Start ${monthName}` }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('month-left')).toHaveText(money(15_000));
  // Nothing came in yet; an income follows on the line under the bar
  await expect(page.getByTestId('month-income')).toHaveText(
    `Income so far: ${money(0)} of ${money(15_000)}`,
  );
  await send(page.request, 'post', '/api/transactions', {
    type: 'Income',
    date: today,
    note: null,
    accountId: ids.wallet,
    categoryId: ids.salary,
    amount: 16_000,
  });
  await page.reload();
  await expect(page.getByTestId('month-income')).toHaveText(
    `Income ${money(16_000)}, ${money(1_000)} more than planned`,
  );

  // The month's budget is changed, never removed
  await page.getByRole('button', { name: 'Change budget' }).click();
  dialog = page.getByRole('dialog', { name: `${monthName}’s budget` });
  await expect(dialog.getByLabel('Month’s budget')).toHaveValue('15 000');
  await expect(dialog.getByRole('button', { name: 'Remove budget' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();

  // Then a budget for a category of Daily living

  // Every group is open, also with nothing planned or spent in it (no accordions)
  await page.getByRole('button', { name: 'Budget for a category in Daily living' }).click();
  dialog = page.getByRole('dialog', { name: 'New budget in Daily living' });
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText('Select a category.')).toBeVisible();
  await dialog.getByRole('radio', { name: 'Food' }).click();
  // More than the month's total: a warning, and it saves (I-050); the slip's key then says by how much, in red (I-051)
  await dialog.getByLabel(`Budget for ${monthName}`).fill('16000');
  await expect(dialog.getByRole('status')).toHaveText(
    `This makes ${monthName} ${money(1_000)} over budget.`,
  );
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('month-free')).toContainText(`Over the budget by ${money(1_000)}`);
  // Lowered to 8 000: it fits again
  const food = page
    .getByRole('region', { name: 'Daily living' })
    .getByTestId('budget-row')
    .filter({ hasText: 'Food' });
  await food.click();
  dialog = page.getByRole('dialog', { name: 'Food' });
  await dialog.getByLabel(`Budget for ${monthName}`).fill('8000');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(food).toContainText(`${money(8_000)} left`);
  // Under the month: Food takes 8 000 of the 15 000, named with its group, as Daily living has no budget of its own
  // (owner's review of PR #139, I-046); the rest is in no group
  const split = page.getByRole('region', { name: /^How the .* is planned$/ });
  await expect(split.getByRole('button', { name: /^Food/ })).toHaveText(
    new RegExp(`^FoodDaily living${money(8_000)}53%$`),
  );
  await expect(split.getByRole('button', { name: /^Daily living/ })).toHaveCount(0);
  await expect(split).toContainText(`Not planned in a group${money(7_000)}47`);
  // The slip's key: free again, and its hint says what it means (I-051)
  const free = page.getByTestId('month-free');
  await expect(free).toContainText(`Free ${money(7_000)}`);
  await free.hover();
  await expect(page.getByRole('tooltip')).toHaveText(en.budget.free.freeHint);

  // Removed: Daily living has nothing planned or spent again
  await food.click();
  dialog = page.getByRole('dialog', { name: 'Food' });
  await dialog.getByRole('button', { name: 'Remove budget' }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page
      .getByRole('region', { name: 'Daily living' })
      .getByRole('button', { name: /^Daily living/ }),
  ).toContainText('Nothing spent');
  await expect(food).toHaveCount(0);

  // Last month, planned through the API: what's left doesn't carry over
  await page.getByRole('button', { name: `${lastName} ${lastMonth.slice(0, 4)}` }).click();
  await expect(page).toHaveURL(new RegExp(`month=${lastMonth}`));
  await expect(page.getByText(`Unspent of ${money(20_000)}`)).toBeVisible();
  await expect(page.getByText('What’s left doesn’t carry over to the next month.')).toBeVisible();

  // Its plan deleted (owner's review of PR #115): the month is not planned, and can be started again
  await page.getByRole('button', { name: `Delete ${lastName}’s plan` }).click();
  dialog = page.getByRole('dialog', { name: `Delete ${lastName}’s plan?` });
  await dialog.getByRole('button', { name: 'Delete plan' }).click();
  await expect(page.getByText(`${lastName}’s plan is deleted`)).toBeVisible();
  await expect(page.getByRole('heading', { name: `${lastName} has no budget yet` })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start empty' })).toBeVisible();
});

test('a group without its own budget counts only its planned categories (I-037)', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The same page on the phone; the flow above runs on both');
  const ids = await plannedLastMonth(page.request, 'budget-outside');
  const categories = (await (await page.request.get('/api/categories')).json()) as {
    groups: { name: string; categories: { id: string; name: string }[] }[];
  };
  const other = categories.groups
    .find((g) => g.name === 'Subscriptions')
    ?.categories.find((c) => c.id !== ids.phone);
  expect(other).toBeDefined();
  // This month: only Phone planned in Subscriptions, all of it spent, and 200 spent in another of its categories
  expect(
    (
      await send(page.request, 'post', '/api/budget/start', {
        month,
        copyLast: false,
        total: 50_000,
      })
    ).status(),
  ).toBe(204);
  expect(
    (
      await send(page.request, 'put', `/api/budget/categories/${ids.phone}`, { month, amount: 300 })
    ).status(),
  ).toBe(204);
  for (const [categoryId, amount] of [
    [ids.phone, 300],
    [other?.id, 200],
  ] as const) {
    const saved = await send(page.request, 'post', '/api/transactions', {
      type: 'Expense',
      date: today,
      note: null,
      accountId: ids.wallet,
      categoryId,
      amount,
    });
    expect(saved.ok()).toBe(true);
  }

  await page.goto('/budget');
  const subscriptions = page.getByRole('region', { name: 'Subscriptions' });
  const head = subscriptions.getByRole('button', { name: /^Subscriptions/ });
  // On plan, not over: the 200 shows apart in a quiet line
  await expect(head).toContainText(`${money(0)} left`);
  await expect(head).toContainText(`${money(300)} of ${money(300)}`);
  await expect(subscriptions).toContainText(`+ ${money(200)} in categories without a budget`);
});

test('the Transactions page’s Budget box lists the first 3 budgets and opens the Budget page for the rest (I-038)', async ({
  page,
}) => {
  const ids = await plannedLastMonth(page.request, 'budget-box');
  // This month from the last (Daily living 10 000, Eating out 3 000), with Food 2 000 and Phone 300, all of Phone spent
  expect(
    (await send(page.request, 'post', '/api/budget/start', { month, copyLast: true })).status(),
  ).toBe(204);
  for (const [categoryId, amount] of [
    [ids.food, 2_000],
    [ids.phone, 300],
  ] as const)
    expect(
      (
        await send(page.request, 'put', `/api/budget/categories/${categoryId}`, { month, amount })
      ).status(),
    ).toBe(204);
  const saved = await send(page.request, 'post', '/api/transactions', {
    type: 'Expense',
    date: today,
    note: null,
    accountId: ids.wallet,
    categoryId: ids.phone,
    amount: 300,
  });
  expect(saved.ok()).toBe(true);

  await page.goto('/transactions');
  const summary = page.getByTestId('budget-summary');
  const rows = summary.getByTestId('budget-summary-row');
  // Phone has nothing left; the rest have all of theirs, in the order of the page: Daily living, Food, then Eating out
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toHaveText(`Phone${money(0)} left`);
  await expect(rows.nth(1)).toHaveText(`Daily living${money(10_000)} left`);
  await expect(rows.nth(2)).toHaveText(`Food${money(2_000)} left`);
  const more = summary.getByTestId('budget-summary-more');
  await expect(more).toHaveText('+ 1 more1 more budget, open the Budget page');
  await more.click();
  await expect(page).toHaveURL(/\/budget$/);
  await expect(page.getByRole('region', { name: 'Daily living' })).toContainText('Food');
});

test('rent is planned in dollars: shown in dollars, counted in hryvnias, an expense in hryvnias converted (I-041)', async ({
  page,
  isMobile,
}) => {
  const ids = await plannedLastMonth(page.request, 'budget-dollars');
  const categories = (await (await page.request.get('/api/categories')).json()) as {
    groups: { id: string; name: string; categories: { id: string; name: string }[] }[];
  };
  const home = categories.groups.find((group) => group.name === 'Home expenses');
  const rentId = home?.categories.find((category) => category.name === 'Rent')?.id;
  // This month: 100 000 in total, Home expenses 60 000
  for (const [url, amount] of [
    ['/api/budget/total', 100_000],
    [`/api/budget/groups/${home?.id ?? ''}`, 60_000],
  ] as const)
    expect((await send(page.request, 'put', url, { month, amount })).status()).toBe(204);
  // The NBU's dollar today, as the API has it (the real NBU locally, the stub in CI)
  const rates = (await (await page.request.get(`/api/rates?date=${today}`)).json()) as {
    rates: { currency: string; rate: number }[];
  };
  const dollar = rates.rates.find((rate) => rate.currency === 'USD')?.rate ?? NaN;
  const usd = (value: number) =>
    `$${String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, NO_BREAK)}`;

  // Rent in dollars from New budget: the currency beside the amount, the hryvnias under it
  await page.goto('/budget');
  await page.getByRole('button', { name: 'Budget for a category in Home expenses' }).click();
  let dialog = page.getByRole('dialog', { name: 'New budget in Home expenses' });
  await dialog.getByRole('radio', { name: 'Rent' }).click();
  await dialog.getByLabel(`Budget for ${monthName}`).fill('1000');
  await dialog.getByRole('button', { name: /^Currency/ }).click();
  await page.getByRole('searchbox', { name: 'Search currencies' }).fill('usd');
  await page.getByRole('button', { name: /^USD/ }).first().click();
  await expect(
    dialog.getByText(`≈ ${money(Math.round(1_000 * dollar))} at today’s NBU rate`),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  const rent = page
    .getByRole('region', { name: 'Home expenses' })
    .getByTestId('budget-row')
    .filter({ hasText: 'Rent' });
  await expect(rent).toContainText(`${usd(1_000)} left`);
  await expect(rent).toContainText(
    `${usd(0)} of ${usd(1_000)} ≈ ${money(Math.round(1_000 * dollar))}`,
  );

  // The quick-add form: a hryvnia expense in Rent leaves its dollars at today's rate
  await page.goto('/transactions');
  dialog = await openAddForm(page, isMobile);
  await typeAmount(dialog, isMobile, '8000');
  await dialog.getByRole('button', { name: form.allCategories }).click();
  await page.getByLabel(form.searchCategories).fill('rent');
  await page
    .getByRole('dialog', { name: form.category })
    .getByRole('button', { name: 'Rent' })
    .click();
  await expect(dialog.getByRole('radio', { name: 'Rent' })).toBeChecked();
  await expect(dialog.getByTestId('amount-left')).toHaveText(
    `Rent: ${usd(1_000)} left, ${usd(1_000 - 8_000 / dollar)} left after this`,
  );

  // Saved, it counts in dollars on the Budget page (each expense at its day's rate)
  await send(page.request, 'post', '/api/transactions', {
    type: 'Expense',
    date: today,
    accountId: ids.wallet,
    categoryId: rentId,
    amount: 8_000,
  });
  await page.goto('/budget');
  await expect(rent).toContainText(`${usd(1_000 - 8_000 / dollar)} left`);
});

test('the month is planned in dollars, and changing the report currency leaves the plan as it was (I-042)', async ({
  page,
}) => {
  const ids = await plannedLastMonth(page.request, 'budget-salary');
  // This month: 30 000 ₴ expected, Daily living 10 000 ₴
  expect(
    (
      await send(page.request, 'post', '/api/budget/start', {
        month,
        copyLast: false,
        total: 30_000,
      })
    ).status(),
  ).toBe(204);
  expect(
    (
      await send(page.request, 'put', `/api/budget/groups/${ids.dailyLiving}`, {
        month,
        amount: 10_000,
      })
    ).status(),
  ).toBe(204);
  // The NBU's dollar today, as the API has it (the real NBU locally, the stub in CI)
  const rates = (await (await page.request.get(`/api/rates?date=${today}`)).json()) as {
    rates: { currency: string; rate: number }[];
  };
  const dollar = rates.rates.find((rate) => rate.currency === 'USD')?.rate ?? NaN;
  const usd = (value: number) =>
    `$${String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, NO_BREAK)}`;

  // The total in dollars from the slip: the currency beside the amount, the hryvnias under it
  await page.goto('/budget');
  const slip = page.getByRole('region', { name: 'The month' });
  await slip.getByRole('button', { name: 'Change budget' }).click();
  const dialog = page.getByRole('dialog', { name: `${monthName}’s budget` });
  await dialog.getByLabel('Month’s budget').fill('2000');
  await dialog.getByRole('button', { name: /^Currency/ }).click();
  await page.getByRole('searchbox', { name: 'Search currencies' }).fill('usd');
  await page.getByRole('button', { name: /^USD/ }).first().click();
  await expect(
    dialog.getByText(`≈ ${money(Math.round(2_000 * dollar))} at today’s NBU rate`),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(slip).toContainText(`Left of ${usd(2_000)} ≈ ${money(Math.round(2_000 * dollar))}`);
  await expect(slip.getByTestId('month-left')).toHaveText(money(Math.round(2_000 * dollar)));
  await expect(slip).toContainText(`≈ ${usd(2_000)}`);

  // A hryvnia expense counts against it in dollars
  await send(page.request, 'post', '/api/transactions', {
    type: 'Expense',
    date: today,
    accountId: ids.wallet,
    categoryId: ids.food,
    amount: 4_150,
  });
  await page.reload();
  // What's left and spent in the report currency, what's left in dollars under it
  await expect(slip.getByTestId('month-left')).toHaveText(
    money(Math.round(2_000 * dollar) - 4_150),
  );
  await expect(slip).toContainText(`≈ ${usd(2_000 - 4_150 / dollar)}`);
  await expect(slip).toContainText(`Spent${money(4_150)}`);
  const daily = page.getByRole('region', { name: 'Daily living' });
  await expect(daily).toContainText(`${money(4_150)} of ${money(10_000)}`);

  // The report currency in dollars: the plan keeps its amounts, Daily living still 10 000 ₴
  const changed = await page.request.put('/api/settings/report-currency', {
    headers: await antiforgery(page.request),
    data: { currency: 'USD' },
  });
  expect(changed.ok()).toBe(true);
  await page.reload();
  // Read in dollars now: Daily living's hryvnias show what they come to in dollars (anchors the reload)
  await expect(daily).toContainText(
    `${money(4_150)} of ${money(10_000)} ≈ ${usd(10_000 / dollar)}`,
  );
  await expect(slip.getByTestId('month-left')).toHaveText(usd(2_000 - 4_150 / dollar));
  await expect(slip).toContainText(`Left of ${usd(2_000)}`);
  await expect(slip).toContainText(`Spent${usd(4_150 / dollar)}`);
  await expect(slip).not.toContainText('≈');
});

test('the API plans each level, also over the one above it (I-050)', async ({
  request,
  isMobile,
}) => {
  test.skip(isMobile, 'The API is the same on the phone');
  const ids = await plannedLastMonth(request, 'budget-api');

  // Starting from the last planned month copies all three levels; a second start is a conflict
  expect(
    (await send(request, 'post', '/api/budget/start', { month, copyLast: true })).status(),
  ).toBe(204);
  expect(
    (
      await send(request, 'post', '/api/budget/start', { month, copyLast: false, total: 5_000 })
    ).status(),
  ).toBe(409);
  const planned = (await (await request.get(`/api/budget?month=${month}`)).json()) as {
    planned: boolean;
    total: number;
    groups: {
      id: string;
      budget: number | null;
      categories: { id: string; budget: number | null }[];
    }[];
  };
  expect(planned.planned).toBe(true);
  expect(planned.total).toBe(20_000);
  expect(planned.groups.find((g) => g.id === ids.dailyLiving)?.budget).toBe(10_000);

  // Categories over their group, the group below its categories, the groups over the total: kept, the page warns
  // (I-050)
  for (const [url, amount] of [
    [`/api/budget/categories/${ids.food}`, 8_000],
    [`/api/budget/groups/${ids.dailyLiving}`, 2_000],
    [`/api/budget/categories/${ids.phone}`, 10_001],
    ['/api/budget/total', 9_000],
  ] as const) {
    expect((await send(request, 'put', url, { month, amount })).status(), url).toBe(204);
  }
  const over = (await (await request.get(`/api/budget?month=${month}`)).json()) as typeof planned;
  expect(over.total).toBe(9_000);
  expect(over.groups.find((g) => g.id === ids.dailyLiving)?.budget).toBe(2_000);
  expect(over.groups.flatMap((g) => g.categories).find((c) => c.id === ids.food)?.budget).toBe(
    8_000,
  );

  // Any amount is saved; no amount removes it
  expect(
    (
      await send(request, 'put', `/api/budget/categories/${ids.food}`, { month, amount: null })
    ).status(),
  ).toBe(204);
  expect(
    (
      await send(request, 'put', `/api/budget/categories/${ids.phone}`, { month, amount: 300 })
    ).status(),
  ).toBe(204);
  expect(
    (
      await send(request, 'put', `/api/budget/categories/${ids.eatingOut}`, { month, amount: null })
    ).status(),
  ).toBe(204);
  const after = (await (await request.get(`/api/budget?month=${month}`)).json()) as typeof planned;
  const budgets = after.groups.flatMap((g) => g.categories).filter((c) => c.budget != null);
  expect(budgets.map((c) => [c.id, c.budget])).toEqual([[ids.phone, 300]]);

  // Every planned month has its budget (I-044): it can't be removed, a month doesn't start empty without it, and
  // no line plans a month alone
  const removed = await send(request, 'put', '/api/budget/total', { month, amount: null });
  expect(removed.status()).toBe(400);
  expect(((await removed.json()) as { errors: { amount: string[] } }).errors.amount[0]).toBe(
    'Every planned month has its budget, what you expect to earn. Start the month with it. It can be changed, not removed.',
  );
  const next = dayjs(`${month}-01`).add(1, 'month').format('YYYY-MM');
  expect(
    (await send(request, 'post', '/api/budget/start', { month: next, copyLast: false })).status(),
  ).toBe(400);
  expect(
    (
      await send(request, 'put', `/api/budget/categories/${ids.phone}`, {
        month: next,
        amount: 300,
      })
    ).status(),
  ).toBe(400);
  expect(
    (await (await request.get(`/api/budget?month=${next}`)).json()) as { planned: boolean },
  ).toMatchObject({ planned: false });

  // Two months ahead is too far
  const far = dayjs(`${month}-01`).add(2, 'month').format('YYYY-MM');
  expect((await request.get(`/api/budget?month=${far}`)).status()).toBe(400);
});

test('on the desktop a long list shows 10 rows until Show all, and its column scrolls with the page (I-057)', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The phone lists everything in the page');
  await page.setViewportSize({ width: 1440, height: 900 });
  await longLists(page.request, 'budget-show-all');
  await page.goto('/budget');
  const main = page.locator('main');
  const outside = page.getByRole('region', { name: 'Spent outside the plan' });
  const rows = outside.getByRole('listitem');
  const showAll = outside.getByRole('button', { name: /^Show all \d+$/ });
  await expect(showAll).toBeVisible();
  const total = Number((await showAll.textContent())?.match(/\d+/)?.[0]);
  expect(total).toBeGreaterThan(10);
  await expect(rows).toHaveCount(10);

  // No scroll of its own: the wheel over the list moves the page, and the column goes with it
  await rows.first().hover();
  const before = {
    scrolled: await main.evaluate((el) => el.scrollTop),
    y: (await rows.first().boundingBox())?.y ?? 0,
  };
  await page.mouse.wheel(0, 200);
  await expect
    .poll(() => main.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(before.scrolled + 100);
  await expect
    .poll(async () => {
      const moved = (await main.evaluate((el) => el.scrollTop)) - before.scrolled;
      return Math.abs(before.y - ((await rows.first().boundingBox())?.y ?? 0) - moved);
    })
    .toBeLessThan(2);

  await showAll.click();
  await expect(rows).toHaveCount(total);
  // Back to 10, its line still on screen
  const showLess = outside.getByRole('button', { name: 'Show less' });
  await showLess.click();
  await expect(rows).toHaveCount(10);
  await expect(showAll).toBeInViewport();

  // Not remembered: opened, then loaded again
  await showAll.click();
  await expect(rows).toHaveCount(total);
  await page.reload();
  await expect(showAll).toBeVisible();
  await expect(rows).toHaveCount(10);
});

test('on a phone the page scrolls from its two lists, to its end and back up (B-034)', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'On the desktop a wheel over the lists is checked with Show all (I-057)');
  await longLists(page.request, 'budget-scroll');
  await page.goto('/budget');
  const main = page.locator('main');
  const scrolled = () => main.evaluate((el) => el.scrollTop);
  const lists = [
    page.getByRole('region', { name: /is planned$/ }),
    page.getByRole('region', { name: 'Spent outside the plan' }),
  ];
  for (const list of lists) {
    // Its last row: in the list itself, not its title, which was never in the scroll area
    const row = list.getByRole('button').last();
    await expect(row).toBeVisible();
    await main.evaluate((el) => {
      el.scrollTo(0, el.scrollHeight);
    });
    // Hovered first: it brings the row into view, which scrolls the page by itself
    await row.hover();
    const before = await scrolled();
    expect(before).toBeGreaterThan(0);
    await page.mouse.wheel(0, -200);
    await expect.poll(scrolled).toBeLessThan(before - 100);
    // And down again from the same list
    await row.hover();
    const up = await scrolled();
    await page.mouse.wheel(0, 100);
    await expect.poll(scrolled).toBeGreaterThan(up);
  }
});

test('an income added to the month’s budget raises it, says so on the slip, and follows the income (I-049)', async ({
  page,
  isMobile,
}) => {
  await plannedLastMonth(page.request, 'budget-income');
  expect(
    (await send(page.request, 'put', '/api/budget/total', { month, amount: 20_000 })).status(),
  ).toBe(204);
  const save = (dialog: Locator, desktopName: string) =>
    dialog.getByRole('button', {
      name: isMobile ? new RegExp(`^(${form.save}|${desktopName})$`) : desktopName,
      exact: !isMobile,
    });
  const toBudget = (dialog: Locator) =>
    dialog.getByRole('checkbox', { name: new RegExp(`^Add to ${monthName}’s budget`) });

  // The income form: off at first, the budget and what it becomes beside it
  await page.goto('/transactions');
  let dialog = await openAddForm(page, isMobile, 'Income');
  await expect(toBudget(dialog)).not.toBeChecked();
  await expect(dialog.getByTestId('to-budget')).toContainText(`(${money(20_000)})`);
  await typeAmount(dialog, isMobile, '1500');
  await expect(dialog.getByTestId('to-budget')).toContainText(
    `(${money(20_000)} → ${money(21_500)})`,
  );
  await toBudget(dialog).check();
  await dialog.getByRole('radio', { name: 'Salary' }).click();
  await save(dialog, form.saveIncome).click();
  await expect(page.getByText('Income saved.')).toBeVisible();

  // The Budget page: the slip's budget is raised, and its hint says what it is made of
  await page.goto('/budget');
  await expect(page.getByTestId('month-left')).toHaveText(money(21_500));
  const figure = page.getByTestId('budget-made');
  await expect(figure).toContainText(money(21_500));
  await figure.focus();
  const tip = page.getByRole('tooltip');
  await expect(tip).toContainText(`Planned${money(20_000)}`);
  await expect(tip).toContainText(`Salary+ ${money(1_500)}`);
  await expect(tip).toContainText(`Budget${money(21_500)}`);

  // Editing the income's amount changes the raise; the box stays on
  await page.goto('/transactions');
  const row = page
    .getByRole('region', { name: /^Today, / })
    .getByRole('button', { name: /Salary/ });
  await row.click();
  dialog = page.getByRole('dialog', { name: 'Edit income' });
  await expect(toBudget(dialog)).toBeChecked();
  if (isMobile) {
    await dialog.getByLabel(form.amount, { exact: true }).click();
    for (let i = 0; i < 4; i++) await dialog.getByRole('button', { name: form.key.back }).click();
  } else await dialog.getByLabel(form.amount, { exact: true }).fill('');
  await typeAmount(dialog, isMobile, '2000');
  await expect(dialog.getByTestId('to-budget')).toContainText(
    `(${money(20_000)} → ${money(22_000)})`,
  );
  await save(dialog, form.saveChanges).click();
  await expect(page.getByText('Changes saved. Wallet:')).toBeVisible();
  await page.goto('/budget');
  await expect(page.getByTestId('month-left')).toHaveText(money(22_000));
  await expect(page.getByTestId('budget-made')).toContainText(money(22_000));

  // Deleting it takes the raise away: the budget is plain again
  await page.goto('/transactions');
  await row.click();
  await page
    .getByRole('dialog', { name: 'Edit income' })
    .getByRole('button', { name: form.deleteLabel.Income })
    .click();
  await page
    .getByRole('dialog', { name: en.transactions.delete.title.Income })
    .getByRole('button', { name: en.transactions.delete.confirm })
    .click();
  await expect(page.getByText('Deleted. Wallet:')).toBeVisible();
  await page.goto('/budget');
  await expect(page.getByTestId('month-left')).toHaveText(money(20_000));
  await expect(page.getByText(`Left of ${money(20_000)}`)).toBeVisible();
  await expect(page.getByTestId('budget-made')).toHaveCount(0);
});

test('a hryvnia income added to a budget in dollars is summed in hryvnias, each part in its own currency (I-060)', async ({
  page,
  isMobile,
}) => {
  await plannedLastMonth(page.request, 'budget-mixed');
  expect(
    (
      await send(page.request, 'put', '/api/budget/total', {
        month,
        amount: 1_000,
        currency: 'USD',
      })
    ).status(),
  ).toBe(204);
  // The NBU's dollar today, as the API has it (the real NBU locally, the stub in CI)
  const rates = (await (await page.request.get(`/api/rates?date=${today}`)).json()) as {
    rates: { currency: string; rate: number }[];
  };
  const dollar = rates.rates.find((rate) => rate.currency === 'USD')?.rate ?? NaN;
  const planned = Math.round(1_000 * dollar);

  // The income form: the brackets in hryvnias, the dollars at today's rate and the gift as it is
  await page.goto('/transactions');
  const dialog = await openAddForm(page, isMobile, 'Income');
  await typeAmount(dialog, isMobile, '2000');
  const option = dialog.getByTestId('to-budget');
  await expect(option).toContainText(`(${money(planned)} → ${money(planned + 2_000)})`);
  await dialog.getByRole('checkbox', { name: new RegExp(`^Add to ${monthName}’s budget`) }).check();
  await expect(option).not.toContainText('NBU');
  await dialog.getByRole('radio', { name: 'Salary' }).click();
  await dialog
    .getByRole('button', {
      name: isMobile ? new RegExp(`^(${form.save}|${form.saveIncome})$`) : form.saveIncome,
      exact: !isMobile,
    })
    .click();
  await expect(page.getByText('Income saved.')).toBeVisible();

  // The Budget page: left of the sum in hryvnias, the hint lists each part in its own currency
  await page.goto('/budget');
  await expect(page.getByTestId('month-left')).toHaveText(money(planned + 2_000));
  const figure = page.getByTestId('budget-made');
  await expect(figure).toContainText(money(planned + 2_000));
  await figure.focus();
  const tip = page.getByRole('tooltip');
  await expect(tip).toContainText(`Planned$1${NO_BREAK}000`);
  await expect(tip).toContainText(`Salary+ ${money(2_000)}`);
  await expect(tip).toContainText(`Budget${money(planned + 2_000)}`);
});

test('jar money spent doesn’t make the month look overspent: taken out to its budget, or left out of it (I-053)', async ({
  page,
  isMobile,
}) => {
  const ids = await plannedLastMonth(page.request, 'budget-jar');
  expect(
    (await send(page.request, 'put', '/api/budget/total', { month, amount: 20_000 })).status(),
  ).toBe(204);
  const jar = await send(page.request, 'post', '/api/jars', {
    name: 'Trip',
    icon: 'Car',
    color: 'Blue',
    currency: 'UAH',
    goal: null,
    by: null,
    note: null,
  });
  const jarId = ((await jar.json()) as { id: string }).id;
  expect(
    (
      await send(page.request, 'post', `/api/jars/${jarId}/moves`, {
        action: 'In',
        accountId: ids.wallet,
        amount: 10_000,
        toJarId: null,
      })
    ).ok(),
  ).toBe(true);

  // Take 4 000 out of the jar, added to the month's budget: the box off at first, the budget and what it becomes beside it
  await page.goto('/jars');
  await page.getByTestId('jar-tile').filter({ hasText: 'Trip' }).click();
  const window = page.getByRole('dialog', { name: 'Trip' });
  await window.getByRole('button', { name: 'Take out' }).click();
  const out = page.getByRole('dialog', { name: 'Take out of Trip' });
  await out.getByLabel('Amount', { exact: true }).fill('4000');
  const toBudget = out.getByRole('checkbox', { name: new RegExp(`^Add to ${monthName}’s budget`) });
  await expect(toBudget).not.toBeChecked();
  await expect(out.getByTestId('take-out-to-budget')).toContainText(
    `(${money(20_000)} → ${money(24_000)})`,
  );
  await toBudget.check();
  await out.getByRole('button', { name: `Take out ${money(4_000)}` }).click();
  await expect(page.getByText(`${money(4_000)} taken out of Trip`)).toBeVisible();
  await window.getByRole('button', { name: /^History/ }).click();
  await expect(
    window.getByText(`Taken out to Wallet, added to ${monthName}’s budget`),
  ).toBeVisible();

  // The Budget page: the budget is raised, its hint names the jar; the month's jar money is still all 10 000 put in
  await page.goto('/budget');
  const figure = page.getByTestId('budget-made');
  await expect(figure).toContainText(money(24_000));
  await expect(page.getByTestId('month-into-jars')).toHaveText(`${money(10_000)} into jars`);
  await figure.focus();
  const tip = page.getByRole('tooltip');
  await expect(tip).toContainText(`Taken out of Trip+ ${money(4_000)}`);
  await expect(tip).toContainText(`Budget${money(24_000)}`);
  const left = (await page.getByTestId('month-left').textContent()) ?? '';

  // An expense left out of the budget: its budget line goes when the box is on
  await page.goto('/transactions');
  const dialog = await openAddForm(page, isMobile, 'Expense');
  await typeAmount(dialog, isMobile, '3000');
  await dialog.getByRole('button', { name: form.allCategories }).click();
  await page.getByLabel(form.searchCategories).fill('eating');
  await page
    .getByRole('dialog', { name: form.category })
    .getByRole('button', { name: 'Eating out' })
    .click();
  await expect(dialog.getByRole('radio', { name: 'Eating out' })).toBeChecked();
  const leaveOut = dialog.getByRole('checkbox', { name: `Don’t count in ${monthName}’s budget` });
  await expect(leaveOut).not.toBeChecked();
  await expect(dialog.getByTestId('amount-left')).toBeVisible();
  await leaveOut.check();
  await expect(leaveOut).toBeChecked();
  await expect(dialog.getByTestId('amount-left')).toHaveCount(0);
  await dialog
    .getByRole('button', {
      name: isMobile ? new RegExp(`^(${form.save}|${form.saveExpense})$`) : form.saveExpense,
      exact: !isMobile,
    })
    .click();
  await expect(page.getByText('Expense saved.')).toBeVisible();
  const row = page
    .getByRole('region', { name: /^Today, / })
    .getByRole('button', { name: /Eating out/ });
  await expect(row.getByRole('img', { name: 'Not counted in the budget' })).toBeVisible();

  // The Budget page: what's left is as it was, and beside Spent what was left out, listed in its hint
  await page.goto('/budget');
  const aside = page.getByTestId('month-not-counted');
  await expect(aside).toHaveText(`${money(3_000)} not counted`);
  await expect(page.getByTestId('month-left')).toHaveText(left);
  await aside.focus();
  await expect(page.getByRole('tooltip')).toContainText(`Still in reports${money(3_000)}`);
});

test('the slip’s two figures never run into each other, whatever the amounts and the phone (B-048)', async ({
  page,
}) => {
  const ids = await plannedLastMonth(page.request, 'slip-figures');
  const ok = async (method: 'post' | 'put', url: string, data: object) => {
    const response = await send(page.request, method, url, data);
    expect(response.ok(), `${method} ${url}`).toBe(true);
    return response;
  };
  const spend = (amount: number) =>
    ok('post', '/api/transactions', {
      type: 'Expense',
      date: today,
      note: null,
      accountId: ids.wallet,
      categoryId: ids.food,
      amount,
    });
  // Over the budget, with money put into a jar and to taxes: the longest line under Spent
  await ok('post', '/api/budget/start', { month, copyLast: false, total: 350_000 });
  await spend(412_600);
  await ok('post', '/api/taxes/preset', {});
  const jar = (await (
    await ok('post', '/api/jars', {
      name: 'Trip',
      icon: 'Car',
      color: 'Blue',
      currency: 'UAH',
      goal: null,
      by: null,
      note: null,
    })
  ).json()) as { id: string };
  await ok('post', `/api/jars/${jar.id}/moves`, {
    action: 'In',
    accountId: ids.wallet,
    amount: 150_000,
    toJarId: null,
  });

  /** Where the two figures' own words are, and whether anything in the figures leaves the slip. */
  const drawn = () =>
    page.getByRole('region', { name: 'The month' }).evaluate(async (slip) => {
      // The figures' own font, wider than the one shown until it has come
      await document.fonts.ready;
      const box = slip.getBoundingClientRect();
      const words = (element: Element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getBoundingClientRect();
      };
      const figures = Array.from(slip.querySelectorAll('dl dd')).map((figure) => {
        const range = document.createRange();
        if (figure.firstChild) range.selectNodeContents(figure.firstChild);
        return range.getBoundingClientRect();
      });
      const [left, spent] = figures;
      return {
        sideBySide: Math.abs(left.top - spent.top) < 4,
        apart: spent.left - left.right >= 8 || spent.top >= left.bottom,
        inside: Array.from(slip.querySelectorAll('dl dt, dl dd, dl dd span')).every(
          (element) => words(element).right <= box.right,
        ),
      };
    });

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/budget');
  await expect(page.getByTestId('month-into-jars')).toContainText('into jars');
  await expect(page.getByTestId('month-into-jars')).toContainText('to taxes');
  expect(await drawn()).toEqual({ sideBySide: true, apart: true, inside: true });
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await drawn()).toMatchObject({ apart: true, inside: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await drawn()).toEqual({ sideBySide: true, apart: true, inside: true });

  // Seven digits don't fit side by side on a phone: one under the other
  await spend(2_000_000);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  await expect(page.getByTestId('month-into-jars')).toContainText('to taxes');
  expect(await drawn()).toEqual({ sideBySide: false, apart: true, inside: true });
});
