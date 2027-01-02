import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import dayjs from 'dayjs';
import { antiforgery, newPerson, signUpThroughApi } from './auth.ts';

// Each run starts with a person of its own (jars are personal); cleanup.teardown.ts deletes them
test.use({ storageState: { cookies: [], origins: [] } });

/** Kyiv's today and its month, as the API counts them. */
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date());
const month = today.slice(0, 7);
const monthName = dayjs(`${month}-01`).format('MMMM');

/** The app writes thousands with no-break spaces: `20 000 ₴`. */
const money = (value: number) =>
  `${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')}\u00a0₴`;

async function send(request: APIRequestContext, method: 'post' | 'put', url: string, data: object) {
  const response = await request[method](url, { headers: await antiforgery(request), data });
  expect(response.ok(), `${method} ${url}: ${String(response.status())}`).toBe(true);
  return response.status() === 204 ? null : ((await response.json()) as { id: string });
}

/** A person with a wallet of 50 000 ₴ since the month's first day. */
async function personWithWallet(request: APIRequestContext, tag: string) {
  expect((await signUpThroughApi(request, newPerson(tag))).ok()).toBe(true);
  const wallet = await send(request, 'post', '/api/accounts', {
    name: 'Wallet',
    currency: 'UAH',
    source: 'Cash',
    sourceName: null,
    bankName: null,
    openingBalance: 50_000,
    openingDate: `${month}-01`,
    cardStyle: 'Envelope',
  });
  return wallet?.id ?? '';
}

async function newJar(request: APIRequestContext, name: string, goal: number, currency = 'UAH') {
  const jar = await send(request, 'post', '/api/jars', {
    name,
    icon: 'Car',
    color: 'Blue',
    currency,
    goal,
    by: null,
    note: null,
  });
  return jar?.id ?? '';
}

test('a jar’s mistakes are red in the border and the words, not in what the field says (I-035)', async ({
  page,
}) => {
  await personWithWallet(page.request, 'jar-mistakes');
  await page.goto('/jars');
  await page.getByRole('button', { name: 'New jar' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'New jar' });
  const name = dialog.getByLabel('Name');
  const goal = dialog.getByLabel('Goal (optional)');
  await expect(name).toBeVisible();
  const color = (element: Element) => getComputedStyle(element).color;
  const placeholder = (element: Element) => getComputedStyle(element, '::placeholder').color;
  const usual = {
    placeholder: await name.evaluate(placeholder),
    typed: await goal.evaluate(color),
  };

  await goal.fill('a lot');
  await dialog.getByRole('button', { name: 'Add jar' }).click();
  const words = dialog.getByText('Give the jar a name.');
  await expect(words).toBeVisible();
  await expect(dialog.getByText('Enter a goal like 40000, or leave it empty.')).toBeVisible();
  // The alert circle stands before the words
  await expect(words.locator('xpath=..').locator('svg')).toBeVisible();
  const red = await words.evaluate(color);

  expect(red).not.toBe(usual.typed);
  expect(await name.evaluate(placeholder)).toBe(usual.placeholder);
  expect(await goal.evaluate(color)).toBe(usual.typed);
  // Red all around, also in focus: the border and the outline on it
  await name.focus();
  await expect(name).toHaveCSS('border-top-color', red);
  await expect(name).toHaveCSS('outline-color', red);
  await expect(goal).toHaveCSS('border-top-color', red);
});

test('Enter pressed again and again puts the money into the jar once (B-049)', async ({ page }) => {
  await personWithWallet(page.request, 'jar-enter-twice');
  await newJar(page.request, 'Car', 400_000);
  let sent = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/moves')) sent += 1;
  });
  await page.goto('/jars');
  await page.getByRole('button', { name: 'Put in Car' }).click();
  const dialog = page.getByRole('dialog', { name: 'Put into Car' });
  await expect(dialog.getByRole('button', { name: /Wallet/ })).toContainText(
    `${money(50_000)} free`,
  );
  await dialog.getByLabel('Amount', { exact: true }).fill('100');

  // While it is being saved, and while the saved form closes
  await expect(async () => {
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden({ timeout: 10 });
  }).toPass({ intervals: [30] });

  const tile = page.getByTestId('jar-tile').filter({ hasText: 'Car' });
  await expect(tile).toContainText(money(100));
  await expect(page.getByTestId('jars-set-aside')).toHaveText(money(100));
  expect(sent).toBe(1);
});

test('a jar is made, money goes in and out, the account says what is free, and the jar closes', async ({
  page,
}) => {
  await personWithWallet(page.request, 'jars');
  await page.goto('/jars');
  await expect(page.getByRole('heading', { level: 1, name: 'Jars' })).toBeVisible();

  // A new jar with a goal
  await page.getByRole('button', { name: 'New jar' }).first().click();
  let dialog = page.getByRole('dialog', { name: 'New jar' });
  await dialog.getByLabel('Name').fill('Car');
  await dialog.getByLabel('Goal (optional)').fill('400000');
  await dialog.getByRole('button', { name: 'Add jar' }).click();
  await expect(page.getByText('Car added')).toBeVisible();
  const tile = page.getByTestId('jar-tile').filter({ hasText: 'Car' });
  await expect(tile).toContainText(`0% of ${money(400_000)}`);

  // Put in from the wallet: its balance stays, 20 000 of it is in the jar
  await page.getByRole('button', { name: 'Put in Car' }).click();
  dialog = page.getByRole('dialog', { name: 'Put into Car' });
  await expect(dialog.getByRole('button', { name: /Wallet/ })).toContainText(
    `${money(50_000)} free`,
  );
  await dialog.getByLabel('Amount', { exact: true }).fill('20000');
  await dialog.getByRole('button', { name: `Put in ${money(20_000)}` }).click();
  await expect(page.getByText(`${money(20_000)} put into Car`)).toBeVisible();
  await expect(tile).toContainText(money(20_000));
  await expect(tile).toContainText(`5% of ${money(400_000)}`);
  await expect(page.getByTestId('jars-set-aside')).toHaveText(money(20_000));
  await expect(page.getByTestId('jars-free')).toHaveText(money(30_000));
  const where = page.getByTestId('jar-money-account').filter({ hasText: 'Wallet' });
  await expect(where).toContainText(`Car ${money(20_000)}`);
  await expect(where).toContainText(`${money(30_000)} free`);

  // Take some out from the jar's window; the history has both
  await tile.click();
  dialog = page.getByRole('dialog', { name: 'Car' });
  await expect(dialog).toContainText(`${money(380_000)} to go`);
  await dialog.getByRole('button', { name: 'Take out' }).click();
  const out = page.getByRole('dialog', { name: 'Take out of Car' });
  await out.getByLabel('Amount', { exact: true }).fill('25000');
  await out.getByRole('button', { name: /^Take out/ }).click();
  await expect(out.getByRole('alert')).toHaveText(`Only ${money(20_000)} of the jar is on Wallet.`);
  await out.getByLabel('Amount', { exact: true }).fill('5000');
  await out.getByRole('button', { name: `Take out ${money(5_000)}` }).click();
  await expect(page.getByText(`${money(5_000)} taken out of Car`)).toBeVisible();
  await expect(
    dialog.getByRole('paragraph').filter({ hasText: new RegExp(`^${money(15_000)}$`) }),
  ).toBeVisible();
  await dialog.getByRole('button', { name: /^History/ }).click();
  await expect(dialog.getByText('Taken out to Wallet')).toBeVisible();
  await expect(dialog.getByText('Put in from Wallet')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  // The Accounts page: the card says what is free above its balance, In total the split
  await page.goto('/accounts');
  await expect(page.getByRole('button', { name: /^Wallet/ })).toContainText(
    `${money(35_000)} free`,
  );
  const totals = page.getByRole('group', { name: 'Totals' });
  await expect(totals).toContainText(`Free ${money(35_000)}`);
  await expect(totals).toContainText(`In jars ${money(15_000)}`);

  // Closing asks first; then the jar is gone and its money free again
  await page.goto('/jars');
  await tile.click();
  dialog = page.getByRole('dialog', { name: 'Car' });
  await dialog.getByRole('button', { name: 'Edit Car' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit Car' });
  await expect(edit.getByText('A jar with money in it keeps its currency.')).toBeVisible();
  await edit.getByRole('button', { name: 'Close jar' }).click();
  const confirm = page.getByRole('dialog', { name: 'Close Car?' });
  await expect(confirm).toContainText(`The ${money(15_000)} in it becomes free to spend`);
  await confirm.getByRole('button', { name: 'Close jar' }).click();
  await expect(page.getByText('Car closed. Its history is kept.')).toBeVisible();
  await expect(page.getByTestId('jar-tile')).toHaveCount(0);
  await expect(page.getByTestId('jars-set-aside')).toHaveText(money(0));
  await page.goto('/accounts');
  const wallet = page.getByRole('button', { name: /^Wallet/ });
  await expect(wallet).toContainText(money(50_000));
  await expect(wallet).not.toContainText('free');
});

test('jars are planned in the month within its total, and its saved money is split across them', async ({
  page,
}) => {
  const walletId = await personWithWallet(page.request, 'jars-budget');
  await newJar(page.request, 'Car', 400_000);
  await newJar(page.request, 'Laptop', 32_000);
  // This month: 30 000 in total, Daily living 10 000, 2 000 spent on food: 28 000 left of the budget (B-032)
  const categories = (await (await page.request.get('/api/categories')).json()) as {
    groups: { id: string; name: string; categories: { id: string; name: string }[] }[];
  };
  const daily = categories.groups.find((g) => g.name === 'Daily living');
  await send(page.request, 'put', '/api/budget/total', { month, amount: 30_000 });
  await send(page.request, 'put', `/api/budget/groups/${daily?.id ?? ''}`, {
    month,
    amount: 10_000,
  });
  await send(page.request, 'post', '/api/transactions', {
    type: 'Expense',
    date: today,
    note: null,
    accountId: walletId,
    categoryId: daily?.categories.find((c) => c.name === 'Food')?.id,
    amount: 2_000,
  });

  await page.goto('/budget');
  await expect(page.getByTestId('month-left')).toHaveText(money(28_000));
  const jars = page.getByRole('region', { name: 'Jars', exact: true });

  // Plan two jars
  for (const [name, amount] of [
    ['Car', '5000'],
    ['Laptop', '4000'],
  ] as const) {
    await jars.getByRole('button', { name: `Plan a jar for ${monthName}` }).click();
    const dialog = page.getByRole('dialog', { name: `Plan a jar for ${monthName}` });
    await dialog.getByRole('radio', { name }).click();
    await dialog.getByLabel(`To set aside in ${monthName}`).fill(amount);
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();
  }
  const car = jars.getByTestId('budget-jar-row').filter({ hasText: 'Car' });
  const laptop = jars.getByTestId('budget-jar-row').filter({ hasText: 'Laptop' });
  await expect(car).toContainText(`${money(5_000)} to go`);
  await expect(laptop).toContainText(`${money(4_000)} to go`);
  // The jars' plan is a part of the month's budget beside the groups, not spending: 30 000 less Daily living's 10 000
  // and the jars' 9 000 is free (I-051); the food is within Daily living's budget
  await expect(page.getByTestId('month-free')).toContainText(`Free ${money(11_000)}`);
  const split = page.getByRole('region', { name: /^How the .* is planned$/ });
  await expect(split.getByRole('button', { name: /^Jars/ })).toContainText(money(9_000));

  // More than the month's total: a warning as it is typed, the save would go through (I-050)
  await car.click();
  let dialog = page.getByRole('dialog', { name: `Car in ${monthName}’s plan` });
  await dialog.getByLabel(`To set aside in ${monthName}`).fill('25000');
  await expect(dialog.getByRole('status')).toHaveText(
    `This makes ${monthName} ${money(9_000)} over budget.`,
  );
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  // The saved money: filled by the plan, then one amount changed by hand; the rest stays free
  await expect(jars).toContainText(`${money(28_000)}left of the budgets`);
  await jars.getByRole('button', { name: 'Put into jars' }).click();
  dialog = page.getByRole('dialog', { name: `${monthName}’s saved money into jars` });
  await dialog.getByRole('button', { name: `Fill by ${monthName}’s plan` }).click();
  await expect(dialog.getByLabel('Into Car', { exact: true })).toHaveValue('5000');
  await expect(dialog.getByLabel('Into Laptop', { exact: true })).toHaveValue('4000');
  await dialog.getByLabel('Into Laptop', { exact: true }).fill('2000');
  await expect(dialog).toContainText(`Stays free ${money(21_000)}`);
  // Each jar's account once an amount is typed: the wallet, with what of it is free
  await expect(dialog.getByRole('button', { name: /^From: Wallet/ })).toHaveCount(2);
  await expect(dialog.getByRole('button', { name: /^From: Wallet/ }).first()).toContainText(
    `${money(48_000)} free`,
  );
  await dialog.getByRole('button', { name: `Put ${money(7_000)} into jars` }).click();
  await expect(
    page.getByText(`${money(7_000)} put into jars, ${money(21_000)} stays free`),
  ).toBeVisible();
  await expect(car).toContainText('Set aside');
  await expect(laptop).toContainText(`${money(2_000)} to go`);
  await expect(jars).toContainText(`${money(7_000)} of it is in jars already.`);
  // Not an expense, but it comes out of what's left of the month (I-043): spent stays, left goes down
  await expect(page.getByTestId('month-left')).toHaveText(money(21_000));
  await expect(page.getByTestId('month-into-jars')).toHaveText(`${money(7_000)} into jars`);

  // The jar's window names the month's saved money
  await page.goto('/jars');
  await page.getByTestId('jar-tile').filter({ hasText: 'Car' }).click();
  dialog = page.getByRole('dialog', { name: 'Car' });
  await expect(dialog).toContainText(
    `${monthName}’s plan: ${money(5_000)} of ${money(5_000)} set aside`,
  );
  await dialog.getByRole('button', { name: /^History/ }).click();
  await expect(dialog.getByText(`${monthName}’s saved money`)).toBeVisible();
});

test('all the saved money goes into one jar with one tap (I-065)', async ({ page }) => {
  await personWithWallet(page.request, 'jars-all-into-one');
  await newJar(page.request, 'Car', 400_000);
  await newJar(page.request, 'Laptop', 40_000);
  await send(page.request, 'put', '/api/budget/total', { month, amount: 20_000 });

  await page.goto('/budget');
  await expect(page.getByTestId('month-left')).toHaveText(money(20_000));
  const saved = page.getByRole('region', { name: 'Saved money' });
  await saved.getByRole('button', { name: 'Put into jars' }).click();
  const dialog = page.getByRole('dialog', { name: `${monthName}’s saved money into jars` });

  // What another jar's amount leaves, then all of it
  const car = dialog.getByLabel('Into Car', { exact: true });
  const laptop = dialog.getByLabel('Into Laptop', { exact: true });
  await car.fill('5000');
  await dialog.getByRole('button', { name: 'Rest into Laptop' }).click();
  await expect(laptop).toHaveValue('15000');
  await laptop.fill('');
  await car.fill('');
  await dialog.getByRole('button', { name: 'All into Car' }).click();
  await expect(car).toHaveValue('20000');
  await expect(dialog).toContainText(`Stays free ${money(0)}`);

  await dialog.getByRole('button', { name: `Put ${money(20_000)} into jars` }).click();
  await expect(page.getByTestId('month-into-jars')).toHaveText(`${money(20_000)} into jars`);
  await expect(page.getByTestId('month-left')).toHaveText(money(0));
});

test('money spent over a group’s budget or outside the plan isn’t saved (B-032)', async ({
  page,
}) => {
  const walletId = await personWithWallet(page.request, 'jars-overspent');
  const jarId = await newJar(page.request, 'Car', 400_000);
  // 13 000 in total, Daily living 10 000 and Home expenses 3 000; 6 000 on food, 5 000 on rent and 3 000 on
  // Entertainment, which has no budget: Daily living leaves 4 000, but the month spent 14 000 of its 13 000
  const categories = (await (await page.request.get('/api/categories')).json()) as {
    groups: { id: string; name: string; categories: { id: string; name: string }[] }[];
  };
  const group = (name: string) => categories.groups.find((g) => g.name === name);
  await send(page.request, 'put', '/api/budget/total', { month, amount: 13_000 });
  await send(page.request, 'put', `/api/budget/groups/${group('Daily living')?.id ?? ''}`, {
    month,
    amount: 10_000,
  });
  await send(page.request, 'put', `/api/budget/groups/${group('Home expenses')?.id ?? ''}`, {
    month,
    amount: 3_000,
  });
  for (const [groupName, amount] of [
    ['Daily living', 6_000],
    ['Home expenses', 5_000],
    ['Entertainment', 3_000],
  ] as const) {
    await send(page.request, 'post', '/api/transactions', {
      type: 'Expense',
      date: today,
      note: null,
      accountId: walletId,
      categoryId: group(groupName)?.categories[0]?.id,
      amount,
    });
  }

  await page.goto('/budget');
  const saved = page.getByRole('region', { name: 'Saved money' });
  await expect(saved).toContainText(`${money(0)}left of the budgets`);
  await expect(saved.getByText('Nothing to put into jars')).toBeVisible();
  await expect(saved.getByRole('button', { name: 'Put into jars' })).toHaveCount(0);

  // Nor through the API: the 4 000 Daily living left can't go into a jar
  const response = await page.request.post('/api/jars/saved-money', {
    headers: await antiforgery(page.request),
    data: {
      month,
      way: 'LeftOfBudgets',
      parts: [{ jarId, accountId: walletId, amount: 4_000 }],
    },
  });
  expect(response.status()).toBe(400);
  expect(await response.text()).toContain('more than the month');
});

test('money put into a jar comes out of the month’s left, and spending past it shows the month over (I-043)', async ({
  page,
}) => {
  const walletId = await personWithWallet(page.request, 'jars-left');
  const jarId = await newJar(page.request, 'Car', 400_000);
  const categories = (await (await page.request.get('/api/categories')).json()) as {
    groups: { id: string; name: string; categories: { id: string; name: string }[] }[];
  };
  const food = categories.groups
    .find((g) => g.name === 'Daily living')
    ?.categories.find((c) => c.name === 'Food')?.id;
  // A month of 20 000; 15 000 put into the car's jar by hand on the Jars page
  await send(page.request, 'put', '/api/budget/total', { month, amount: 20_000 });
  const moveMoney = (action: 'In' | 'Out', amount: number) =>
    send(page.request, 'post', `/api/jars/${jarId}/moves`, {
      action,
      accountId: walletId,
      amount,
      toJarId: null,
    });
  await moveMoney('In', 15_000);

  await page.goto('/budget');
  const left = page.getByTestId('month-left');
  await expect(left).toHaveText(money(5_000));
  await expect(page.getByTestId('month-into-jars')).toHaveText(`${money(15_000)} into jars`);

  // 10 000 more spent: 5 000 over, as any other over
  await send(page.request, 'post', '/api/transactions', {
    type: 'Expense',
    date: today,
    note: null,
    accountId: walletId,
    categoryId: food,
    amount: 10_000,
  });
  await page.reload();
  const slip = page.getByRole('region', { name: 'The month' });
  await expect(slip).toContainText(`Over the ${money(20_000)}`);
  await expect(left).toHaveText(money(5_000));
  // The saved money: 10 000 left of the budget, all of it in the jar already
  const saved = page.getByRole('region', { name: 'Saved money' });
  await expect(saved).toContainText(`${money(15_000)} of it is in jars already.`);
  await expect(saved.getByText('Nothing more to put into jars')).toBeVisible();
  // The Transactions page's box says the month is over too
  await page.goto('/transactions');
  await expect(page.getByTestId('budget-summary')).toContainText(`${money(5_000)} over`);

  // 8 000 taken back out: 3 000 left
  await moveMoney('Out', 8_000);
  await page.goto('/budget');
  await expect(slip).toContainText(`Left of ${money(20_000)}`);
  await expect(left).toHaveText(money(3_000));
  await expect(page.getByTestId('month-into-jars')).toHaveText(`${money(7_000)} into jars`);
});

test('earlier money put into a jar leaves the month’s budget and its saved money alone, and can be counted again (B-045, B-046)', async ({
  page,
}) => {
  await personWithWallet(page.request, 'jars-earlier');
  await newJar(page.request, 'Car', 400_000);
  await send(page.request, 'put', '/api/budget/total', { month, amount: 20_000 });

  // 30 000 of earlier money, more than the month's budget
  await page.goto('/jars');
  await page.getByRole('button', { name: 'Put in Car' }).click();
  let dialog = page.getByRole('dialog', { name: 'Put into Car' });
  await dialog.getByLabel('Amount', { exact: true }).fill('30000');
  await dialog.getByRole('checkbox', { name: `Don’t count in ${monthName}’s budget` }).check();
  await dialog.getByRole('button', { name: `Put in ${money(30_000)}` }).click();
  await expect(page.getByText(`${money(30_000)} put into Car`)).toBeVisible();

  // The month isn't over, and what it saved can still go into the jar
  await page.goto('/budget');
  const slip = page.getByRole('region', { name: 'The month' });
  const left = page.getByTestId('month-left');
  await expect(left).toHaveText(money(20_000));
  await expect(slip).toContainText(`Left of ${money(20_000)}`);
  const saved = page.getByRole('region', { name: 'Saved money' });
  await saved.getByRole('button', { name: 'Put into jars' }).click();
  dialog = page.getByRole('dialog', { name: `${monthName}’s saved money into jars` });
  await dialog.getByLabel('Into Car', { exact: true }).fill('5000');
  await dialog.getByRole('button', { name: `Put ${money(5_000)} into jars` }).click();
  await expect(left).toHaveText(money(15_000));
  await expect(page.getByTestId('month-into-jars')).toHaveText(`${money(5_000)} into jars`);

  // Counted after all, from the jar's history: the month is over by what it has less
  await page.goto('/jars');
  await page.getByTestId('jar-tile').filter({ hasText: 'Car' }).click();
  dialog = page.getByRole('dialog', { name: 'Car' });
  await dialog.getByRole('button', { name: /^History/ }).click();
  const line = dialog.getByRole('button', { name: /^Put in from Wallet/ });
  await line.click();
  await expect(
    dialog.getByRole('checkbox', { name: `Don’t count in ${monthName}’s budget` }),
  ).toBeChecked();
  const change = page.waitForResponse(
    (response) => response.request().method() === 'PUT' && response.url().includes('/moves/'),
  );
  await dialog.getByRole('checkbox', { name: `Don’t count in ${monthName}’s budget` }).uncheck();
  expect((await change).ok()).toBe(true);
  await page.goto('/budget');
  await expect(slip).toContainText(`Over the ${money(20_000)}`);
  await expect(left).toHaveText(money(15_000));
});

test('a jar in dollars is planned in dollars and gets the month’s saved money (I-039)', async ({
  page,
}) => {
  await personWithWallet(page.request, 'jars-dollars');
  await newJar(page.request, 'Pillow', 10_000, 'USD');
  // This month: 30 000 in total, Daily living 10 000 and nothing spent: 30 000 left of the budget (B-032)
  const categories = (await (await page.request.get('/api/categories')).json()) as {
    groups: { id: string; name: string }[];
  };
  const daily = categories.groups.find((g) => g.name === 'Daily living');
  await send(page.request, 'put', '/api/budget/total', { month, amount: 30_000 });
  await send(page.request, 'put', `/api/budget/groups/${daily?.id ?? ''}`, {
    month,
    amount: 10_000,
  });
  // Today's NBU rate, as the page gets it
  const budget = (await (await page.request.get(`/api/budget?month=${month}`)).json()) as {
    jarRates: Record<string, number | string>;
  };
  const rate = Number(budget.jarRates.USD);
  expect(rate).toBeGreaterThan(0);
  const inHryvnias = Math.round(100 * rate);

  // The only jar is in dollars: the card is there all the same
  await page.goto('/budget');
  const jars = page.getByRole('region', { name: 'Jars', exact: true });
  await jars.getByRole('button', { name: `Plan a jar for ${monthName}` }).click();
  let dialog = page.getByRole('dialog', { name: `Plan a jar for ${monthName}` });
  await expect(dialog.getByRole('radio', { name: 'Pillow' })).toBeChecked();
  await dialog.getByLabel(`To set aside in ${monthName}`).fill('100');
  await expect(dialog).toContainText(`≈ ${money(inHryvnias)} at today’s NBU rate`);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();

  const pillow = jars.getByTestId('budget-jar-row').filter({ hasText: 'Pillow' });
  await expect(pillow).toContainText('$100 to go');
  await expect(pillow).toContainText(`$0 of $100 ≈ ${money(inHryvnias)} set aside`);
  // In hryvnias it is a part of the total beside the groups
  const split = page.getByRole('region', { name: /^How the .* is planned$/ });
  await expect(split.getByRole('button', { name: /^Jars/ })).toContainText(money(inHryvnias));

  // The saved money is in hryvnias: filled by the plan, from the hryvnia wallet
  await jars.getByRole('button', { name: 'Put into jars' }).click();
  dialog = page.getByRole('dialog', { name: `${monthName}’s saved money into jars` });
  await dialog.getByRole('button', { name: `Fill by ${monthName}’s plan` }).click();
  await expect(dialog.getByLabel('Into Pillow', { exact: true })).toHaveValue(String(inHryvnias));
  await expect(dialog).toContainText('≈ $100 into the jar');
  await expect(dialog.getByRole('button', { name: /^From: Wallet/ })).toBeVisible();
  await dialog.getByRole('button', { name: `Put ${money(inHryvnias)} into jars` }).click();
  await expect(
    page.getByText(`${money(inHryvnias)} put into jars, ${money(30_000 - inHryvnias)} stays free`),
  ).toBeVisible();
  await expect(pillow).toContainText('Set aside');
  await expect(jars).toContainText(`${money(inHryvnias)} of it is in jars already.`);
});

/** The jars' names in the order they stand on the shelf. */
async function shelf(page: Page) {
  const texts = await page.getByTestId('jar-tile').allTextContents();
  return texts.map((text) => /^[A-Za-z]+/.exec(text)?.[0]);
}

/** The middle of a jar's glass, and how far it is from the first jar's. */
async function glassOf(page: Page, name: string) {
  const tile = await page.getByTestId('jar-tile').filter({ hasText: name }).boundingBox();
  const first = await page.getByTestId('jar-tile').first().boundingBox();
  if (!tile || !first) throw new Error(`No jar ${name}`);
  return {
    x: tile.x + tile.width / 2,
    y: tile.y + 80,
    dx: first.x - tile.x,
    dy: first.y - tile.y,
  };
}

test('a jar is dragged to the front, stays there, and the budget lists the jars in the same order', async ({
  page,
}) => {
  await personWithWallet(page.request, 'jars-order');
  const car = await newJar(page.request, 'Car', 400_000);
  await newJar(page.request, 'Sofa', 20_000);
  const trip = await newJar(page.request, 'Trip', 80_000);
  await send(page.request, 'post', '/api/budget/start', { month, copyLast: false, total: 20_000 });
  await send(page.request, 'put', `/api/budget/jars/${car}`, { month, amount: 1_000 });
  await send(page.request, 'put', `/api/budget/jars/${trip}`, { month, amount: 2_000 });

  await page.goto('/jars');
  await expect(page.getByTestId('jar-tile')).toHaveCount(3);
  expect(await shelf(page)).toEqual(['Car', 'Sofa', 'Trip']);

  const from = await glassOf(page, 'Trip');
  const saved = page.waitForResponse('**/api/jars/order');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - 20, from.y, { steps: 3 });
  await page.mouse.move(from.x + from.dx, from.y + from.dy, { steps: 10 });
  await page.mouse.up();
  expect((await saved).status()).toBe(204);
  expect(await shelf(page)).toEqual(['Trip', 'Car', 'Sofa']);
  // Letting go of a dragged jar doesn't open it; a click still does
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByTestId('jar-tile').first().click();
  await expect(page.getByRole('dialog', { name: 'Trip' })).toBeVisible();

  await page.reload();
  await expect(page.getByTestId('jar-tile')).toHaveCount(3);
  expect(await shelf(page)).toEqual(['Trip', 'Car', 'Sofa']);

  // Planned Car first, listed in the new order
  await page.goto('/budget');
  const rows = page.getByTestId('budget-jar-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText('Trip');
  await expect(rows.nth(1)).toContainText('Car');
});

test('on the phone a finger held on a jar drags it, and a swipe over it doesn’t', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'touch only');
  await personWithWallet(page.request, 'jars-touch');
  for (const name of ['Car', 'Sofa', 'Trip', 'Bike', 'Lamp', 'Desk'])
    await newJar(page.request, name, 20_000);
  let saves = 0;
  page.on('request', (request) => {
    if (request.url().endsWith('/api/jars/order')) saves++;
  });
  await page.goto('/jars');
  await expect(page.getByTestId('jar-tile')).toHaveCount(6);
  // The totals above the shelf move it when they come
  await expect(page.getByTestId('jars-set-aside')).toBeVisible();

  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    });
  const draw = async (from: { x: number; y: number }, dx: number, dy: number, hold: number) => {
    await touch('touchStart', from.x, from.y);
    // The hold itself is what is tested: 350 ms lift the jar
    await page.waitForTimeout(hold);
    for (let step = 1; step <= 10; step++)
      await touch('touchMove', from.x + (dx * step) / 10, from.y + (dy * step) / 10);
    await touch('touchEnd', 0, 0);
  };
  /** How far the page is scrolled, whatever box scrolls it. */
  const scrolled = () =>
    page
      .getByTestId('jar-tile')
      .first()
      .evaluate((tile) => {
        let sum = 0;
        for (let el: Element | null = tile; el; el = el.parentElement) sum += el.scrollTop;
        return sum;
      });

  // A held jar is dragged, and the page stays
  const sofa = await glassOf(page, 'Sofa');
  const saved = page.waitForResponse('**/api/jars/order');
  await draw(sofa, sofa.dx, sofa.dy, 600);
  expect((await saved).status()).toBe(204);
  await expect.poll(() => shelf(page)).toEqual(['Sofa', 'Car', 'Trip', 'Bike', 'Lamp', 'Desk']);
  expect(await scrolled()).toBe(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // A swipe that starts on a jar scrolls the page; a drag over the same way would have saved a new order
  const trip = await glassOf(page, 'Trip');
  await draw(trip, 0, -300, 0);
  await expect.poll(scrolled).toBeGreaterThan(100);
  await page.reload();
  await expect(page.getByTestId('jar-tile')).toHaveCount(6);
  expect(await shelf(page)).toEqual(['Sofa', 'Car', 'Trip', 'Bike', 'Lamp', 'Desk']);
  expect(saves).toBe(1);
});

test('the Taxes jar is left out of the month’s jars, and the saved money’s form fits a phone (B-051, B-052)', async ({
  page,
}) => {
  const wallet = await personWithWallet(page.request, 'jars-no-taxes');
  const car = await newJar(page.request, 'Car', 400_000);
  await send(page.request, 'post', '/api/taxes/preset', {});
  await send(page.request, 'put', '/api/budget/total', { month, amount: 200_000 });
  await send(page.request, 'post', `/api/jars/${car}/moves`, {
    action: 'In',
    accountId: wallet,
    amount: 5_000,
    toJarId: null,
  });
  const jars = (await (await page.request.get('/api/jars')).json()) as {
    id: string;
    isTaxReserve: boolean;
  }[];
  const taxes = jars.find((jar) => jar.isTaxReserve)?.id ?? '';
  expect(taxes).not.toBe('');

  // The server takes neither money moved into it nor a plan for it
  const headers = await antiforgery(page.request);
  const moved = await page.request.post(`/api/jars/${car}/moves`, {
    headers,
    data: { action: 'Move', accountId: wallet, amount: 1_000, toJarId: taxes },
  });
  expect(moved.status()).toBe(409);
  const planned = await page.request.put(`/api/budget/jars/${taxes}`, {
    headers,
    data: { month, amount: 1_000 },
  });
  expect(planned.status()).toBe(404);

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/budget');
  await page.getByRole('button', { name: `Plan a jar for ${monthName}` }).click();
  let dialog = page.getByRole('dialog', { name: `Plan a jar for ${monthName}` });
  await expect(dialog.getByRole('radio', { name: 'Car' })).toBeAttached();
  await expect(dialog.getByRole('radio', { name: 'Taxes' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await page.getByRole('button', { name: 'Put into jars' }).click();
  dialog = page.getByRole('dialog', { name: `${monthName}’s saved money into jars` });
  await expect(dialog.getByLabel('Into Car', { exact: true })).toBeVisible();
  await expect(dialog.getByLabel('Into Taxes', { exact: true })).toHaveCount(0);
  for (const width of [375, 320]) {
    await page.setViewportSize({ width, height: 812 });
    const tooWide = await dialog.evaluate(async (form) => {
      await document.fonts.ready;
      return Array.from(form.querySelectorAll('[class*="viewport"]')).map(
        (area) => area.scrollWidth - area.clientWidth,
      );
    });
    expect(tooWide, `${String(width)} px`).toEqual([0]);
  }
});

test('a finished month’s saved money fills its own plan for a jar, not this month’s (B-053)', async ({
  page,
}) => {
  const before = dayjs(`${month}-01`).subtract(1, 'month');
  const last = before.format('YYYY-MM');
  const lastName = before.format('MMMM');
  await personWithWallet(page.request, 'jars-last-saved');
  const car = await newJar(page.request, 'Car', 400_000);
  for (const planned of [last, month]) {
    await send(page.request, 'put', '/api/budget/total', { month: planned, amount: 20_000 });
    await send(page.request, 'put', `/api/budget/jars/${car}`, { month: planned, amount: 3_000 });
  }

  await page.goto(`/budget?month=${last}`);
  const jars = page.getByRole('region', { name: 'Jars' });
  await jars.getByRole('button', { name: 'Put into jars' }).click();
  const dialog = page.getByRole('dialog', { name: `${lastName}’s saved money into jars` });
  await dialog.getByRole('button', { name: `Fill by ${lastName}’s plan` }).click();
  await expect(dialog.getByLabel('Into Car', { exact: true })).toHaveValue('3000');
  await dialog.getByRole('button', { name: `Put ${money(3_000)} into jars` }).click();
  await expect(dialog).toBeHidden();

  // Done in its own month, and not offered a second time
  const row = page.getByTestId('budget-jar-row').filter({ hasText: 'Car' });
  await expect(row).toContainText(`${money(3_000)} of ${money(3_000)} set aside`);
  await jars.getByRole('button', { name: 'Put into jars' }).click();
  await dialog.getByRole('button', { name: `Fill by ${lastName}’s plan` }).click();
  await expect(dialog).toContainText('Plan done');
  await expect(dialog.getByLabel('Into Car', { exact: true })).toHaveValue('');

  // This month's plan is still to be set aside, on its page and in the jar's window
  await page.goto('/budget');
  await expect(row).toContainText(`${money(0)} of ${money(3_000)} set aside`);
  await page.goto('/jars');
  await page.getByTestId('jar-tile').filter({ hasText: 'Car' }).click();
  await expect(page.getByRole('dialog', { name: 'Car' })).toContainText(
    `${monthName}’s plan: ${money(0)} of ${money(3_000)} set aside`,
  );
});
