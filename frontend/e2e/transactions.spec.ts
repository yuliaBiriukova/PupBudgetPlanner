import { expect, test, type Locator, type Page } from '@playwright/test';
import dayjs from 'dayjs';
import en from '../src/shared/i18n/locales/en.json' with { type: 'json' };
import { antiforgery, newPerson, signUpThroughApi } from './auth.ts';
import { openAddForm } from './add.ts';

// Each run starts with a person of its own, so the first visit has no transactions; cleanup.teardown.ts deletes them
test.use({ storageState: { cookies: [], origins: [] } });

const form = en.transactions.form;

/** The phone's keys that are named, not labelled with what they type. */
const KEY_NAMES: Record<string, string> = {
  '.': form.key.point,
  '+': form.key.plus,
  '-': form.key.minus,
};

/**
 * Types the amount: on the app's own keys on the phone, which come up on a tap on the amount (I-028), into the display
 * on the desktop.
 */
async function typeAmount(dialog: Locator, isMobile: boolean, amount: string) {
  if (!isMobile) {
    await dialog.getByLabel(form.amount, { exact: true }).fill(amount);
    return;
  }
  await dialog.getByLabel(form.amount, { exact: true }).click();
  const keys = dialog.getByRole('group', { name: form.keys });
  for (const key of amount)
    await keys.getByRole('button', { name: KEY_NAMES[key] ?? key, exact: true }).click();
}

/** Clears the amount: Backspace on the phone's keys, the field emptied on the desktop. */
async function clearAmount(dialog: Locator, isMobile: boolean, digits: number) {
  if (!isMobile) {
    await dialog.getByLabel(form.amount, { exact: true }).fill('');
    return;
  }
  await dialog.getByLabel(form.amount, { exact: true }).click();
  for (let i = 0; i < digits; i++)
    await dialog.getByRole('button', { name: form.key.back }).click();
}

/** The number fits its display: not scrolled under the currency sign (B-006: `135 ₴`, `$414`). */
async function expectNumberFits(input: Locator) {
  await expect
    .poll(() => input.evaluate((field: HTMLInputElement) => field.scrollWidth - field.clientWidth))
    .toBeLessThanOrEqual(0);
}

/** Save: on the phone the keys' Save, or the type's own once the keys fold away for a note (I-017). */
const saveButton = (dialog: Locator, isMobile: boolean, desktopName: string) =>
  dialog.getByRole('button', {
    name: isMobile ? new RegExp(`^(${form.save}|${desktopName})$`) : desktopName,
    exact: !isMobile,
  });

async function addAccount(
  page: Page,
  name: string,
  openingBalance: number,
  source: 'Bank' | 'Cash',
  currency = 'UAH',
) {
  const added = await page.request.post('/api/accounts', {
    headers: await antiforgery(page.request),
    data: {
      name,
      currency,
      source,
      sourceName: null,
      bankName: source === 'Bank' ? 'Monobank' : null,
      openingBalance,
      openingDate: '2026-10-01',
      cardStyle: source === 'Bank' ? 'Solid' : 'Envelope',
    },
  });
  expect(added.ok()).toBe(true);
}

test('a person adds an expense from an account’s card, changes it, deletes it, and adds an income', async ({
  page,
  isMobile,
}) => {
  const response = await signUpThroughApi(page.request, newPerson('transactions'));
  expect(response.ok()).toBe(true);
  await addAccount(page, 'Mono black', 1000, 'Bank');
  await addAccount(page, 'Wallet', 500, 'Cash');

  // From the + on Wallet's card: that account is picked
  await page.goto('/accounts');
  await page.getByRole('button', { name: 'Add a transaction from Wallet' }).click();
  let dialog = page.getByRole('dialog', { name: 'Add expense' });
  await expect(dialog.getByRole('button', { name: /^Account:/ })).toContainText('Wallet');
  // Narrow digits in the display font fit their box, the ₴ clear of them (B-006)
  await typeAmount(dialog, isMobile, '135');
  await expectNumberFits(dialog.getByLabel(form.amount, { exact: true }));
  await clearAmount(dialog, isMobile, 3);
  await typeAmount(dialog, isMobile, '250');
  // No transactions yet: the category is found in All categories
  await dialog.getByRole('button', { name: form.allCategories }).click();
  await page.getByLabel(form.searchCategories).fill('food');
  await page
    .getByRole('dialog', { name: form.category })
    .getByRole('button', { name: 'Food' })
    .click();
  await expect(dialog.getByRole('radio', { name: 'Food' })).toBeChecked();
  await dialog.getByLabel(form.note, { exact: true }).fill('Silpo');
  await saveButton(dialog, isMobile, form.saveExpense).click();

  await expect(page.getByText('Expense saved. Wallet:')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Wallet/ })).toContainText('250 ₴');

  // An account with a transaction can only be archived (I-011)
  await page.getByRole('button', { name: /^Wallet/ }).click();
  const account = page.getByRole('dialog', { name: 'Edit Wallet' });
  await expect(
    account.getByRole('button', { name: en.accounts.form.end.deleteButton }),
  ).toBeDisabled();
  await expect(account).toContainText('It has 1 transaction, so it can only be archived.');
  await account.getByRole('button', { name: en.common.close }).click();

  // On the Transactions page: change it
  await page.goto('/transactions');
  // On the day's receipt (the desktop's Where it went has a Food line too)
  const row = page.getByRole('region', { name: /^Today, / }).getByRole('button', { name: /Food/ });
  await expect(row).toContainText('Wallet, Silpo');
  await expect(row).toContainText('−250 ₴');
  await row.click();
  dialog = page.getByRole('dialog', { name: 'Edit expense' });
  await clearAmount(dialog, isMobile, 3);
  await typeAmount(dialog, isMobile, '300');
  await saveButton(dialog, isMobile, form.saveChanges).click();
  await expect(page.getByText('Changes saved. Wallet:')).toBeVisible();
  await expect(row).toContainText('−300 ₴');

  // Delete asks first and says what the balance goes back to
  await row.click();
  await page
    .getByRole('dialog', { name: 'Edit expense' })
    .getByRole('button', { name: form.deleteLabel.Expense })
    .click();
  const ask = page.getByRole('dialog', { name: en.transactions.delete.title.Expense });
  await expect(ask).toContainText('Wallet goes back to 500 ₴.');
  await ask.getByRole('button', { name: en.transactions.delete.confirm }).click();
  await expect(page.getByText('Deleted. Wallet:')).toBeVisible();
  await expect(page.getByRole('heading', { name: en.transactions.list.emptyTitle })).toBeVisible();

  // An income from the main +: its own categories
  await page.getByRole('button', { name: en.shell.addTransaction }).first().click();
  dialog = page.getByRole('dialog', { name: 'Add expense' });
  await dialog.getByText(en.transactions.types.Income, { exact: true }).click();
  dialog = page.getByRole('dialog', { name: 'Add income' });
  await typeAmount(dialog, isMobile, '1500');
  await dialog.getByRole('radio', { name: 'Salary' }).click();
  await saveButton(dialog, isMobile, form.saveIncome).click();
  await expect(page.getByText('Income saved.')).toBeVisible();
  await expect(
    page.getByRole('region', { name: /^Today, / }).getByRole('button', { name: /Salary/ }),
  ).toContainText('+1 500 ₴');
});

test('a person exchanges $100 for hryvnias at the bank’s rate; both balances change, and come back on delete', async ({
  page,
  isMobile,
}) => {
  const response = await signUpThroughApi(page.request, newPerson('transfers'));
  expect(response.ok()).toBe(true);
  await addAccount(page, 'Mono black', 1000, 'Bank');
  await addAccount(page, 'Mono dollars', 500, 'Bank', 'USD');

  // From the + on the dollars card, switched to Transfer: that account is the From, the other one the To
  await page.goto('/accounts');
  await page.getByRole('button', { name: 'Add a transaction from Mono dollars' }).click();
  await page
    .getByRole('dialog', { name: 'Add expense' })
    .getByText(en.transactions.types.Transfer, { exact: true })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Add transfer' });
  await expect(dialog.getByRole('button', { name: /^From/ })).toContainText('Mono dollars');
  await expect(dialog.getByRole('button', { name: /^To/ })).toContainText('Mono black');
  await expect(dialog.getByRole('radiogroup', { name: form.category })).toHaveCount(0);

  // $100 out; the bank gave 4 490 ₴ (the NBU's suggestion is replaced)
  const from = dialog.getByLabel('From Mono dollars');
  const to = dialog.getByLabel('To Mono black');
  // A sign before the number: $414 fits, its first 4 not cut under the $ (B-006)
  if (isMobile) {
    await from.click();
    const keys = dialog.getByRole('group', { name: form.keys });
    for (const key of '414') await keys.getByRole('button', { name: key, exact: true }).click();
    await expectNumberFits(from);
    for (let i = 0; i < 3; i++) await keys.getByRole('button', { name: form.key.back }).click();
  } else {
    await from.fill('414');
    await expectNumberFits(from);
    await from.fill('');
  }
  if (isMobile) {
    const keys = dialog.getByRole('group', { name: form.keys });
    for (const key of '100') await keys.getByRole('button', { name: key, exact: true }).click();
    await to.click();
    for (const key of '4490') await keys.getByRole('button', { name: key, exact: true }).click();
  } else {
    await from.fill('100');
    await to.fill('4490');
  }
  await expect(to).toHaveValue('4 490');
  await expect(dialog).toContainText('Your rate: $1 = 44.90 ₴.');
  await saveButton(dialog, isMobile, form.saveTransfer).click();

  // The notification counts both; both cards have their new balances
  await expect(page.getByText('Exchange saved.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Mono dollars/ })).toContainText('$400');
  await expect(page.getByRole('button', { name: /^Mono black/ })).toContainText('5 490 ₴');

  // Listed as an exchange; deleting it gives both balances back
  await page.goto('/transactions');
  const row = page.getByRole('button', { name: /^Exchange/ });
  await expect(row).toContainText('Mono dollars');
  await expect(row).toContainText('4 490 ₴');
  await row.click();
  await page
    .getByRole('dialog', { name: 'Edit exchange' })
    .getByRole('button', { name: form.deleteLabel.Exchange })
    .click();
  const ask = page.getByRole('dialog', { name: en.transactions.delete.title.Exchange });
  await expect(ask).toContainText('Mono dollars goes back to $500, Mono black to 1 000 ₴.');
  await ask.getByRole('button', { name: en.transactions.delete.confirm }).click();
  await expect(page.getByText('Deleted.')).toBeVisible();

  await page.goto('/accounts');
  await expect(page.getByRole('button', { name: /^Mono dollars/ })).toContainText('$500');
  await expect(page.getByRole('button', { name: /^Mono black/ })).toContainText('1 000 ₴');
});

/**
 * Adds a transaction through the API, as the form would: of today unless `date` says another; `currency` tells
 * same-named accounts apart.
 */
async function addExpense(
  page: Page,
  accountName: string,
  categoryName: string,
  amount: number,
  note: string,
  currency?: string,
  date?: string,
) {
  const accounts = (await (await page.request.get('/api/accounts')).json()) as {
    accounts: { id: string; name: string; currency: string }[];
  };
  const categories = (await (await page.request.get('/api/categories')).json()) as {
    groups: { kind: string; categories: { id: string; name: string }[] }[];
  };
  const added = await page.request.post('/api/transactions', {
    headers: await antiforgery(page.request),
    data: {
      type: 'Expense',
      date: date ?? new Date().toLocaleDateString('sv', { timeZone: 'Europe/Kyiv' }),
      accountId: accounts.accounts.find(
        (item) => item.name === accountName && (!currency || item.currency === currency),
      )?.id,
      categoryId: categories.groups
        .filter((group) => group.kind === 'Expense')
        .flatMap((group) => group.categories)
        .find((item) => item.name === categoryName)?.id,
      amount,
      note,
    },
  });
  expect(added.ok()).toBe(true);
}

test('a person finds the month’s eating out, changes one on its receipt and deletes another; the filter stays in the address', async ({
  page,
  isMobile,
}) => {
  const response = await signUpThroughApi(page.request, newPerson('list'));
  expect(response.ok()).toBe(true);
  await addAccount(page, 'Mono black', 5000, 'Bank');
  await addAccount(page, 'Wallet', 1000, 'Cash');
  await addExpense(page, 'Mono black', 'Food', 612, 'Silpo');
  await addExpense(page, 'Wallet', 'Eating out', 380, 'Lunch');
  await addExpense(page, 'Mono black', 'Eating out', 150, 'Coffee');

  // The month's totals on top, today's receipt with what it cost
  await page.goto('/transactions');
  const totals = page.getByRole('region', { name: en.transactions.totals.label });
  await expect(totals).toContainText('1 142 ₴');
  const receipt = page.getByRole('region', { name: /^Today, / });
  await expect(receipt).toContainText('Total−1 142 ₴');

  // Eating out picked: in Where it went on the desktop, in the Filters sheet on the phone
  if (isMobile) {
    await page.getByRole('button', { name: en.transactions.filters.button }).click();
    const sheet = page.getByRole('dialog', { name: en.transactions.filters.label });
    await sheet.getByRole('button', { name: /^Eating out/ }).click();
    await sheet.getByRole('button', { name: 'Show 2 transactions' }).click();
  } else {
    await page
      .getByRole('region', { name: en.transactions.where.spent })
      .getByRole('button', { name: /^Eating out/ })
      .click();
  }
  await expect(page).toHaveURL(/category=/);
  // The picked category's lines first, so "no Food" isn't seen while the list is drawn again (I-033)
  await expect(receipt.getByRole('button', { name: /^Eating out/ }).first()).toBeVisible();
  await expect(receipt.getByRole('button', { name: /^Food/ })).toHaveCount(0);
  await expect(totals).toContainText(en.transactions.totals.spentPicked);
  await expect(totals).toContainText('530 ₴');

  // A reload keeps it
  await page.reload();
  await expect(
    isMobile
      ? page.getByRole('button', { name: 'Clear category: Eating out' })
      : page.getByRole('button', { name: 'Showing Eating out only. Show all categories' }),
  ).toBeVisible();
  await expect(totals).toContainText('530 ₴');

  // Changed on its receipt: the line and the totals follow
  await receipt.getByRole('button', { name: /^Eating out.*Lunch/ }).click();
  let dialog = page.getByRole('dialog', { name: 'Edit expense' });
  await clearAmount(dialog, isMobile, 3);
  await typeAmount(dialog, isMobile, '400');
  await saveButton(dialog, isMobile, form.saveChanges).click();
  await expect(page.getByText('Changes saved. Wallet:')).toBeVisible();
  await expect(receipt.getByRole('button', { name: /^Eating out.*Lunch/ })).toContainText('−400 ₴');
  await expect(totals).toContainText('550 ₴');

  // Deleted after asking: gone from the receipt and the totals
  await receipt.getByRole('button', { name: /^Eating out.*Coffee/ }).click();
  dialog = page.getByRole('dialog', { name: 'Edit expense' });
  await dialog.getByRole('button', { name: form.deleteLabel.Expense }).click();
  const ask = page.getByRole('dialog', { name: en.transactions.delete.title.Expense });
  await expect(ask).toContainText('Mono black goes back to');
  await ask.getByRole('button', { name: en.transactions.delete.confirm }).click();
  await expect(page.getByText('Deleted. Mono black:')).toBeVisible();
  await expect(receipt.getByRole('button', { name: /^Eating out.*Coffee/ })).toHaveCount(0);
  await expect(totals).toContainText('400 ₴');
});

test('a note used before is suggested while typing the next one; two letters and a tap fill it in', async ({
  page,
  isMobile,
}) => {
  const response = await signUpThroughApi(page.request, newPerson('notes'));
  expect(response.ok()).toBe(true);
  await addAccount(page, 'Mono black', 5000, 'Bank');

  // The first time the note is typed in full
  await page.goto('/transactions');
  await openAddForm(page, isMobile);
  let dialog = page.getByRole('dialog', { name: 'Add expense' });
  await typeAmount(dialog, isMobile, '612');
  await dialog.getByRole('button', { name: form.allCategories }).click();
  await page.getByLabel(form.searchCategories).fill('food');
  await page
    .getByRole('dialog', { name: form.category })
    .getByRole('button', { name: 'Food' })
    .click();
  await dialog.getByLabel(form.note, { exact: true }).fill('Silpo, wine for Friday');
  await saveButton(dialog, isMobile, form.saveExpense).click();
  await expect(page.getByText('Expense saved. Mono black:')).toBeVisible();

  // The next time two letters bring it back; on the phone the app's keys fold away while the note is typed
  await openAddForm(page, isMobile);
  dialog = page.getByRole('dialog', { name: 'Add expense' });
  await typeAmount(dialog, isMobile, '450');
  await dialog.getByLabel(form.note, { exact: true }).pressSequentially('si');
  if (isMobile) await expect(dialog.getByRole('group', { name: form.keys })).toBeHidden();
  await page
    .getByRole('listbox', { name: form.noteSuggestions })
    .getByRole('option', { name: 'Silpo, wine for Friday' })
    .click();
  await expect(dialog.getByLabel(form.note, { exact: true })).toHaveValue('Silpo, wine for Friday');
  await saveButton(dialog, isMobile, form.saveExpense).click();
  await expect(page.getByText('Expense saved. Mono black:')).toBeVisible();

  await expect(
    page.getByRole('region', { name: /^Today, / }).getByRole('button', { name: /−450 ₴/ }),
  ).toContainText('Mono black, Silpo, wine for Friday');
});

test('on the phone a new note leaves no empty gap above Save; an earlier one’s list shows under it, above Save', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'The desktop’s list opens over the page: the form makes it no room');
  const response = await signUpThroughApi(page.request, newPerson('note-gap'));
  expect(response.ok()).toBe(true);
  await addAccount(page, 'Mono black', 5000, 'Bank');
  await addExpense(page, 'Mono black', 'Food', 612, 'Silpo, wine for Friday');

  // The room the phone's keyboard leaves (B-009)
  await page.setViewportSize({ width: 375, height: 520 });
  await page.goto('/transactions');
  await openAddForm(page, isMobile);
  const dialog = page.getByRole('dialog', { name: 'Add expense' });
  const note = dialog.getByLabel(form.note, { exact: true });
  const save = dialog.getByRole('button', { name: form.saveExpense });
  /** Pixels from the bottom of `above` to the top of Save. */
  const gapAbove = async (above: Locator) => {
    const [top, bottom] = [await save.boundingBox(), await above.boundingBox()];
    if (!top || !bottom) throw new Error('not on screen');
    return top.y - (bottom.y + bottom.height);
  };

  // A note never used before: no list, Save right under the Note. "No list" counts once the API has answered for
  // the text, not after a fixed wait (I-033)
  const answered = page.waitForResponse(
    (response) =>
      response.url().includes('/api/transactions/notes') &&
      new URL(response.url()).searchParams.get('text') === 'кфс',
  );
  await note.pressSequentially('кфс');
  await answered;
  await expect(page.getByRole('listbox', { name: form.noteSuggestions })).toBeHidden();
  await expect(note).toBeInViewport({ ratio: 1 });
  expect(await gapAbove(note)).toBeLessThanOrEqual(32);

  // The start of an earlier note: the Note goes up as far as the list under it needs, Save right after it (B-014)
  await note.fill('');
  await note.pressSequentially('si');
  const list = page.getByRole('listbox', { name: form.noteSuggestions });
  await expect(list.getByRole('option', { name: 'Silpo, wine for Friday' })).toBeVisible();
  await expect.poll(() => gapAbove(list)).toBeLessThanOrEqual(32);
  await expect(note).toBeInViewport({ ratio: 1 });
  expect(await gapAbove(list)).toBeGreaterThanOrEqual(0);
});

test('on the phone Save comes right after the Note’s list, short or long, with no empty gap', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'The desktop’s list opens over the page: the form makes it no room');
  const response = await signUpThroughApi(page.request, newPerson('list-gap'));
  expect(response.ok()).toBe(true);
  await addAccount(page, 'Mono black', 5000, 'Bank');
  for (const note of ['Silpo', 'Silpo, wine for Friday', 'Simcard top-up', 'Sushi', 'Salon'])
    await addExpense(page, 'Mono black', 'Food', 100, note);

  // The room the phone's keyboard leaves (B-014)
  await page.setViewportSize({ width: 375, height: 520 });
  await page.goto('/transactions');
  await openAddForm(page, isMobile);
  const dialog = page.getByRole('dialog', { name: 'Add expense' });
  const note = dialog.getByLabel(form.note, { exact: true });
  const save = dialog.getByRole('button', { name: form.saveExpense });
  const list = page.getByRole('listbox', { name: form.noteSuggestions });
  /** Pixels from the list's last row to the top of Save. */
  const gapUnderList = async () => {
    const [top, bottom] = [await save.boundingBox(), await list.boundingBox()];
    if (!top || !bottom) throw new Error('not on screen');
    return top.y - (bottom.y + bottom.height);
  };
  /** The whole list above Save, at most 32 px from it: no empty gap. */
  const rightAboveSave = async (rows: number) => {
    await expect(list.getByRole('option')).toHaveCount(rows);
    await expect.poll(gapUnderList).toBeLessThanOrEqual(32);
    expect(await gapUnderList()).toBeGreaterThanOrEqual(0);
    await expect(note).toBeInViewport({ ratio: 1 });
  };

  // One note: the Note goes up only as far as its one row needs
  await note.pressSequentially('sus');
  await rightAboveSave(1);
  // The most notes, then fewer as the note is typed on: the room grows and shrinks with the list
  await note.fill('');
  await note.pressSequentially('s');
  await rightAboveSave(5);
  await note.pressSequentially('i');
  await rightAboveSave(3);
});

/** A receipt's date as the app says it: with the year when it isn't this year's, as last month's is in January (B-044). */
const receiptDate = (day: dayjs.Dayjs) =>
  day.format(day.year() === dayjs().year() ? 'D MMM' : 'D MMM YYYY');

test('a day picked in the calendar: Add transaction starts on it, and the saved one is on its receipt', async ({
  page,
  isMobile,
}) => {
  const response = await signUpThroughApi(page.request, newPerson('picked-day'));
  expect(response.ok()).toBe(true);
  await addAccount(page, 'Mono black', 1000, 'Bank');
  // The 15th of last month: always in the past, and on another week than today
  const day = dayjs().subtract(1, 'month').date(15);

  await page.goto(`/transactions?month=${day.format('YYYY-MM')}`);
  const calendar = page.getByRole('region', { name: en.transactions.calendar.title });
  await expect(calendar).toBeVisible();
  // Folded on the phone: the whole month first
  const unfold = calendar.getByRole('button', { name: /show the whole month$/ });
  if (await unfold.isVisible()) await unfold.click();
  await calendar
    .getByRole('button', { name: new RegExp(`^${day.format('dddd D MMMM')}:`) })
    .click();
  await expect(page.getByText(`Only ${day.format('dddd, D MMM')}`)).toBeVisible();

  // The shell's button: the sidebar's on the desktop, the floating + and its − on the phone (I-030)
  const dialog = await openAddForm(page, isMobile);
  await expect(dialog.getByRole('radio', { name: day.format('dddd, D MMM YYYY') })).toBeChecked();
  await typeAmount(dialog, isMobile, '120');
  await dialog.getByRole('button', { name: form.allCategories }).click();
  await page.getByLabel(form.searchCategories).fill('food');
  await page
    .getByRole('dialog', { name: form.category })
    .getByRole('button', { name: 'Food' })
    .click();
  await saveButton(dialog, isMobile, form.saveExpense).click();

  await expect(page.getByText('Expense saved. Mono black:')).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: new RegExp(`, ${receiptDate(day)}$`) })
      .getByRole('button', { name: /Food/ }),
  ).toContainText('−120 ₴');
});

test('the picked day in the calendar has its black ring inside it, right after the tap (B-011)', async ({
  page,
}) => {
  const response = await signUpThroughApi(page.request, newPerson('ring'));
  expect(response.ok()).toBe(true);
  await addAccount(page, 'Mono black', 1000, 'Bank');
  // Last month's first Monday: on the calendar's left edge, where the ring was squeezed against the card
  const month = dayjs().subtract(1, 'month').date(1);
  const monday = month.add((8 - month.day()) % 7, 'day');

  await page.goto(`/transactions?month=${month.format('YYYY-MM')}`);
  const calendar = page.getByRole('region', { name: en.transactions.calendar.title });
  await expect(calendar).toBeVisible();
  const unfold = calendar.getByRole('button', { name: /show the whole month$/ });
  if (await unfold.isVisible()) await unfold.click();
  const day = calendar.getByRole('button', {
    name: new RegExp(`^${monday.format('dddd D MMMM')}:`),
  });
  await day.click();
  await expect(day).toHaveAttribute('aria-pressed', 'true');

  // Still hovered, as the phone leaves a tapped day: the black ring, not the hover's grey one, and drawn inside the
  // day, where the next day can't cover it
  const ring = await day.evaluate((cell) => ({
    hovered: cell.matches(':hover'),
    shadow: getComputedStyle(cell).boxShadow,
    text: getComputedStyle(document.body).color,
  }));
  expect(ring.hovered).toBe(true);
  expect(ring.shadow).toBe(`${ring.text} 0px 0px 0px 2px inset`);
});

test('the calendar’s weeks are whole: a tap on the month before’s day opens that month on it (I-036)', async ({
  page,
}) => {
  const response = await signUpThroughApi(page.request, newPerson('neighbour-day'));
  expect(response.ok()).toBe(true);
  await addAccount(page, 'Mono black', 1000, 'Bank');
  // A past month whose 1st isn't a Monday, so its first week starts in the month before
  let month = dayjs().subtract(1, 'month').startOf('month');
  while (month.day() === 1) month = month.subtract(1, 'month');
  const before = month.subtract(1, 'day');
  await addExpense(
    page,
    'Mono black',
    'Food',
    275,
    'Silpo',
    undefined,
    before.format('YYYY-MM-DD'),
  );

  await page.goto(`/transactions?month=${month.format('YYYY-MM')}`);
  const calendar = page.getByRole('region', { name: en.transactions.calendar.title });
  await expect(calendar).toBeVisible();
  const unfold = calendar.getByRole('button', { name: /show the whole month$/ });
  if (await unfold.isVisible()) await unfold.click();
  // Only its date: no amount, though 275 ₴ was spent that day
  const name = `${before.format('dddd D MMMM')}, opens ${before.format('MMMM')}`;
  const neighbour = calendar.getByRole('button', { name });
  // Its label (for screen readers) and the date: nothing else
  await expect(neighbour).toHaveText(`${name}${String(before.date())}`);
  await neighbour.click();

  await expect(page.getByText(`Only ${before.format('dddd, D MMM')}`)).toBeVisible();
  await expect(
    page.getByRole('region', { name: en.transactions.totals.label }).getByRole('button', {
      name: new RegExp(`^Period:\\s*${before.format('MMMM YYYY')}$`),
    }),
  ).toBeVisible();
  await expect(
    calendar.getByRole('button', { name: new RegExp(`^${before.format('dddd D MMMM')}: `) }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page
      .getByRole('region', { name: new RegExp(`, ${receiptDate(before)}$`) })
      .getByRole('button', { name: /Food/ }),
  ).toContainText('−275 ₴');
});

test('on the desktop, a month with many categories: Show all brings the last one, which stays on screen once picked (I-057)', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Where it went is in the Filters sheet on the phone');
  const response = await signUpThroughApi(page.request, newPerson('where'));
  expect(response.ok()).toBe(true);
  await addAccount(page, 'Mono black', 50000, 'Bank');
  const categories = (await (await page.request.get('/api/categories')).json()) as {
    groups: { kind: string; categories: { name: string }[] }[];
  };
  const names = categories.groups
    .filter((group) => group.kind === 'Expense')
    .flatMap((group) => group.categories)
    .slice(0, 14)
    .map((category) => category.name);
  expect(names).toHaveLength(14);
  // Largest first, so the last one added is the list's last
  for (const [index, name] of names.entries()) {
    await addExpense(page, 'Mono black', name, 1000 - index * 50, `Test ${String(index)}`);
  }

  await page.goto('/transactions');
  const where = page.getByRole('region', { name: en.transactions.where.spent });
  const rows = where.getByRole('listitem');
  const showAll = where.getByRole('button', { name: 'Show all 14' });
  await expect(showAll).toBeVisible();
  await expect(rows).toHaveCount(10);

  // The last category, reached with the page's own scroll
  await showAll.click();
  await expect(rows).toHaveCount(14);
  const last = rows.last().getByRole('button');
  await expect(last).toContainText(names.at(-1) ?? '');
  await last.click();
  await expect(page).toHaveURL(/category=/);
  await expect(last).toHaveAttribute('aria-pressed', 'true');
  await expect(rows).toHaveCount(14);

  // Loaded again with it picked: the whole list, or the picked row would be hidden
  await page.reload();
  await expect(last).toHaveAttribute('aria-pressed', 'true');
  await expect(rows).toHaveCount(14);
  // Picked off, the list stays as it is until Show less
  await last.click();
  await expect(page).not.toHaveURL(/category=/);
  await expect(last).toHaveAttribute('aria-pressed', 'false');
  await expect(rows).toHaveCount(14);
  await where.getByRole('button', { name: 'Show less' }).click();
  await expect(rows).toHaveCount(10);
  await expect(showAll).toBeInViewport();
});

test('on the desktop, a long account list scrolls with its bar beside the rows, not over the balances', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The list is a sheet on the phone, its rows clear of the bar');
  const response = await signUpThroughApi(page.request, newPerson('account-bar'));
  expect(response.ok()).toBe(true);
  // More accounts than fit in the list, so it scrolls (B-005)
  for (let index = 0; index < 10; index += 1) {
    await addAccount(page, `Account ${String(index)}`, 48211 + index, 'Bank');
  }

  await page.goto('/transactions');
  await page.getByRole('button', { name: en.shell.addTransaction }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Add expense' });
  await dialog.getByRole('button', { name: new RegExp(`^${form.account}:`) }).click();
  const list = page.getByRole('dialog', { name: form.account });
  const rows = list.getByRole('button');
  await expect(rows).toHaveCount(10);
  // Under the pointer the bar shows, widest
  await rows.nth(1).hover();
  await page.mouse.wheel(0, 100);
  const bar = list.locator('.mantine-ScrollArea-scrollbar');
  await expect(bar).toBeVisible();
  const barLeft = (await bar.boundingBox())?.x ?? 0;
  expect(barLeft).toBeGreaterThan(0);
  for (const row of await rows.all()) {
    const box = await row.boundingBox();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(barLeft);
  }
});

test('the account list shows each account’s bank and currency, the one used last first; the dollar “Mono” picked by its row', async ({
  page,
  isMobile,
}) => {
  const response = await signUpThroughApi(page.request, newPerson('account-list'));
  expect(response.ok()).toBe(true);
  // An account per currency in one bank, with the same name (I-024)
  await addAccount(page, 'Mono', 1000, 'Bank');
  await addAccount(page, 'Mono', 500, 'Bank', 'USD');
  await addAccount(page, 'Wallet', 300, 'Cash');
  // The dollar Mono used, then the Wallet: the Wallet is used last, the hryvnia Mono never
  await addExpense(page, 'Mono', 'Food', 20, 'Silpo', 'USD');
  await addExpense(page, 'Wallet', 'Eating out', 80, 'Lunch');

  await page.goto('/transactions');
  await openAddForm(page, isMobile);
  const dialog = page.getByRole('dialog', { name: 'Add expense' });
  const field = dialog.getByRole('button', { name: new RegExp(`^${form.account}:`) });
  await expect(field).toContainText('Wallet');
  await field.click();
  const list = page.getByRole('list', { name: form.accounts });
  const rows = list.getByRole('button');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText(/Wallet\s*Cash\s*220\s₴\s*UAH/);
  await expect(rows.nth(1)).toContainText(/Mono\s*Monobank\s*\$480\s*USD/);
  await expect(rows.nth(2)).toContainText(/Mono\s*Monobank\s*1\s000\s₴\s*UAH/);
  await expect(rows.nth(0)).toHaveAttribute('aria-pressed', 'true');

  // The dollar Mono, told apart by its code: the amount is in dollars
  await rows.nth(1).click();
  await expect(field).toContainText('$480');
  const amount = dialog.getByLabel(form.amount, { exact: true });
  await expect(amount.locator('xpath=ancestor::div[1]')).toContainText('$');
  await typeAmount(dialog, isMobile, '15');
  await expect(amount.locator('xpath=ancestor::div[1]')).not.toContainText('₴');
});

test('a receipt’s cents added up on the amount: the sum is saved rounded, on the phone’s keys in a phone’s order', async ({
  page,
  isMobile,
}) => {
  const response = await signUpThroughApi(page.request, newPerson('cents'));
  expect(response.ok()).toBe(true);
  await addAccount(page, 'Mono black', 1000, 'Bank');

  await page.goto('/transactions');
  const dialog = await openAddForm(page, isMobile);
  if (isMobile) {
    // 1 2 3 on top, ⌫ right above Save (I-027); the keys come up on a tap on the amount (I-028)
    await dialog.getByLabel(form.amount, { exact: true }).click();
    const keys = dialog.getByRole('group', { name: form.keys });
    await expect(keys).toBeInViewport({ ratio: 1 });
    const box = async (name: string) => {
      const found = await keys.getByRole('button', { name, exact: true }).boundingBox();
      if (!found) throw new Error(`No ${name} key`);
      return found;
    };
    expect((await box('1')).y).toBeLessThan((await box('7')).y);
    const back = await box(form.key.back);
    const save = await box(form.save);
    expect(back.x).toBe(save.x);
    expect(back.y).toBeLessThan(save.y);
  }
  await typeAmount(dialog, isMobile, '12.30+45.80');
  await expect(dialog).toContainText('= 58 ₴');
  await dialog.getByRole('button', { name: form.allCategories }).click();
  await page.getByLabel(form.searchCategories).fill('food');
  await page
    .getByRole('dialog', { name: form.category })
    .getByRole('button', { name: 'Food' })
    .click();
  await saveButton(dialog, isMobile, form.saveExpense).click();

  await expect(page.getByText('Expense saved. Mono black:')).toBeVisible();
  await expect(
    page.getByRole('region', { name: /^Today, / }).getByRole('button', { name: /Food/ }),
  ).toContainText('−58 ₴');
});

/** A finger from the middle of `from`, `dx` to the side and a little down: real touch events, as a phone sends them. */
async function touchSwipe(page: Page, from: Locator, dx: number) {
  const box = await from.boundingBox();
  if (!box) throw new Error('nothing to swipe');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 10; i++)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + (dx * i) / 10, y: y + i }],
    });
  // The finger rests before it lifts: after a fling Chrome uses the next tap to stop it, and the page gets no click
  await page.waitForTimeout(200);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

test('a swipe on the totals moves the month, and the next tap on its name counts (F-020, I-062)', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'A mouse doesn’t swipe: the desktop has the arrows');
  expect((await signUpThroughApi(page.request, newPerson('month-swipe'))).ok()).toBe(true);
  await addAccount(page, 'Mono black', 1000, 'Bank');
  await page.goto('/transactions');
  const totals = page.getByRole('region', { name: en.transactions.totals.label });
  const month = (back: number) =>
    totals.getByRole('button', {
      name: new RegExp(dayjs().startOf('month').subtract(back, 'month').format('MMMM')),
    });
  await expect(month(0)).toBeVisible();
  await expect(totals.getByText(en.transactions.totals.spent)).toBeVisible();

  await touchSwipe(page, totals, 100);
  await expect(month(1)).toBeVisible();
  await touchSwipe(page, totals, -100);
  await expect(month(0)).toBeVisible();

  await month(0).tap();
  await expect(page.getByRole('dialog', { name: en.transactions.period.title })).toBeVisible();
});

test('a swipe on the form’s days moves the week, from any day, and keeps the picked day and the form (I-062)', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'A mouse doesn’t swipe: the desktop has the arrows');
  expect((await signUpThroughApi(page.request, newPerson('week-swipe'))).ok()).toBe(true);
  await addAccount(page, 'Mono black', 1000, 'Bank');
  await page.goto('/transactions');
  await openAddForm(page, isMobile);
  const dialog = page.getByRole('dialog', { name: 'Add expense' });
  const week = dialog.getByRole('radiogroup', { name: new RegExp(form.dateLabel) });
  const dayOf = (day: dayjs.Dayjs) =>
    week.getByRole('radio', { name: day.format('dddd, D MMM YYYY') });
  const now = dayjs();
  await expect(dayOf(now)).toBeChecked();
  await expect(dayOf(now)).toBeInViewport({ ratio: 1 });

  /** A finger from the row's day `from` (0 is Monday), `dx` to the side. */
  const swipe = (from: number, dx: number) =>
    touchSwipe(page, week.getByRole('radio').nth(from), dx);

  // Right: the week before, from Sunday, which this week can't pick yet unless it is today
  await swipe(6, -20);
  await swipe(6, 40);
  await swipe(6, -120);
  await expect(dayOf(now)).toBeChecked();
  await swipe(5, 60);
  await expect(dayOf(now.subtract(7, 'day'))).toBeVisible();
  await expect(week.getByRole('radio', { checked: true })).toHaveCount(0);

  // Left: this week again, today still picked, the form where it was
  await swipe(4, -100);
  await expect(dayOf(now)).toBeChecked();
  await expect(dialog).toBeInViewport();

  // The first tap after a swipe counts
  await swipe(1, 100);
  await dayOf(now.subtract(7, 'day')).tap();
  await expect(dayOf(now.subtract(7, 'day'))).toBeChecked();
});

test('the phone keys come up on a tap on the amount and fold away with Back or a swipe down, not the form', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'The desktop has no keys: the amount is typed');
  const response = await signUpThroughApi(page.request, newPerson('fold-keys'));
  expect(response.ok()).toBe(true);
  await addAccount(page, 'Mono black', 1000, 'Bank');

  await page.goto('/transactions');
  await openAddForm(page, isMobile);
  const dialog = page.getByRole('dialog', { name: 'Add expense' });
  const keys = dialog.getByRole('group', { name: form.keys });
  const amount = dialog.getByLabel(form.amount, { exact: true });

  // Folded until the amount is tapped: Save alone
  await expect(dialog.getByRole('button', { name: form.saveExpense })).toBeVisible();
  await expect(keys).toBeHidden();
  await typeAmount(dialog, isMobile, '45');
  await expect(keys).toBeVisible();

  // Back folds the keys and keeps the amount; the next Back closes the form, on the same page
  await page.goBack();
  await expect(keys).toBeHidden();
  await expect(dialog).toBeVisible();
  await expect(amount).toHaveValue('45');
  await page.goBack();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/transactions$/);

  // A swipe down on the keys folds them; the form stays with its amount. Measured once they have slid in
  await openAddForm(page, isMobile);
  await typeAmount(dialog, isMobile, '7');
  await expect(keys).toBeInViewport({ ratio: 1 });
  const box = await keys.boundingBox();
  if (!box) throw new Error('no keys');
  const x = box.x + box.width / 2;
  const y = box.y + 80;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) await page.mouse.move(x, y + i * 10);
  await page.mouse.up();
  await expect(keys).toBeHidden();
  await expect(dialog).toBeVisible();
  await expect(amount).toHaveValue('7');

  // Closed with the keys up, the form leaves no step: Back goes to the page before
  await amount.click();
  await expect(keys).toBeVisible();
  await dialog.getByRole('button', { name: en.common.close }).click();
  await expect(dialog).toBeHidden();
  await expect
    .poll(() => page.evaluate(() => JSON.stringify(window.history.state)))
    .not.toContain('pupPopups');
});

test('the amount low on a short phone screen comes up whole above the keys when tapped, with every digit typed (B-012)', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'The desktop has no keys: the amount is typed');
  // A short phone screen, as the browser's bars leave it: the keys cover the lower part of the form
  await page.setViewportSize({ width: 412, height: 640 });
  const response = await signUpThroughApi(page.request, newPerson('amount-sight'));
  expect(response.ok()).toBe(true);
  await addAccount(page, 'Mono black', 1000, 'Bank');

  await page.goto('/transactions');
  const dialog = await openAddForm(page, isMobile);
  const keys = dialog.getByRole('group', { name: form.keys });
  const amount = dialog.getByLabel(form.amount, { exact: true });
  const display = amount.locator('xpath=ancestor::div[@data-type][1]');
  await expect(amount).toBeVisible();

  /** The form's scroll area and the amount's place on the screen. */
  const places = () =>
    display.evaluate((element) => {
      let scroller = element.parentElement;
      while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY))
        scroller = scroller.parentElement;
      if (!scroller) throw new Error('no scroll area');
      const room = scroller.getBoundingClientRect();
      const { top, bottom } = element.getBoundingClientRect();
      return { roomTop: room.top, roomBottom: room.bottom, top, bottom };
    });

  // In sight while the keys are folded, low enough that they would cover it
  const folded = await places();
  expect(folded.bottom).toBeLessThanOrEqual(folded.roomBottom);

  // Tapped: the keys come up and the form scrolls so the whole amount is right above them
  await amount.click();
  await expect(keys).toBeInViewport({ ratio: 1 });
  const keysTop = (await keys.boundingBox())?.y ?? 0;
  expect(folded.bottom).toBeGreaterThan(keysTop);
  const fitsAboveKeys = async () => {
    const [shown, under] = await Promise.all([places(), keys.boundingBox()]);
    if (!under) return false;
    return shown.top >= shown.roomTop - 1 && shown.bottom <= under.y + 1;
  };
  await expect.poll(fitsAboveKeys).toBe(true);

  for (const key of '125') await keys.getByRole('button', { name: key, exact: true }).click();
  await expect(amount).toHaveValue('125');
  await expect.poll(fitsAboveKeys).toBe(true);
});

test('a sum wider than the amount shows its newest digits as they are typed on the phone keys (B-021)', async ({
  page,
  isMobile,
}) => {
  test.skip(
    !isMobile,
    'The desktop has no keys: the browser follows the caret as a keyboard types',
  );
  const response = await signUpThroughApi(page.request, newPerson('amount-end'));
  expect(response.ok()).toBe(true);
  await addAccount(page, 'Mono black', 1000, 'Bank');

  await page.goto('/transactions');
  const dialog = await openAddForm(page, isMobile);
  const keys = dialog.getByRole('group', { name: form.keys });
  const amount = dialog.getByLabel(form.amount, { exact: true });
  await amount.click();
  await expect(keys).toBeInViewport({ ratio: 1 });

  const names: Record<string, string> = { '+': form.key.plus };
  for (const key of '99+666+66+777+888+12345')
    await keys.getByRole('button', { name: names[key] ?? key, exact: true }).click();
  await expect(amount).toHaveValue('99 + 666 + 66 + 777 + 888 + 12 345');

  // Wider than the display, and scrolled to its end: the last digits in sight, the start out on the left
  const scroll = () =>
    amount.evaluate((input: HTMLInputElement) => ({
      overflow: input.scrollWidth - input.clientWidth,
      left: input.scrollLeft,
    }));
  const typed = await scroll();
  expect(typed.overflow).toBeGreaterThan(0);
  await expect.poll(async () => (await scroll()).left).toBeGreaterThanOrEqual(typed.overflow - 1);

  // ⌫ keeps the end in sight too
  await keys.getByRole('button', { name: form.key.back }).click();
  await expect(amount).toHaveValue('99 + 666 + 66 + 777 + 888 + 1 234');
  await expect
    .poll(async () => {
      const now = await scroll();
      return now.left >= now.overflow - 1;
    })
    .toBe(true);
});

test('the saved toast is in sight: at the top under the header on the phone, clear of the bottom bar; bottom right on the desktop (B-013)', async ({
  page,
  isMobile,
}) => {
  const response = await signUpThroughApi(page.request, newPerson('toast-place'));
  expect(response.ok()).toBe(true);
  await addAccount(page, 'Mono black', 1000, 'Bank');

  await page.goto('/transactions');
  const dialog = await openAddForm(page, isMobile);
  await typeAmount(dialog, isMobile, '125');
  await dialog.getByRole('button', { name: form.allCategories }).click();
  await page.getByLabel(form.searchCategories).fill('food');
  await page
    .getByRole('dialog', { name: form.category })
    .getByRole('button', { name: 'Food' })
    .click();
  await saveButton(dialog, isMobile, form.saveExpense).click();

  const toast = page.getByRole('alert').filter({ hasText: 'Expense saved. Mono black:' });
  await expect(toast).toBeInViewport({ ratio: 1 });
  const screen = page.viewportSize() ?? { width: 0, height: 0 };
  // Once it has slid in: where it rests
  const place = async () => (await toast.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };

  if (isMobile) {
    const header = (await page.locator('header').first().boundingBox()) ?? { y: 0, height: 0 };
    const bar = (await page.getByRole('navigation', { name: en.nav.main }).boundingBox()) ?? {
      y: 0,
    };
    // 8 px under the header, full width with the 16 px gutters, and far above the bottom bar
    await expect
      .poll(async () => Math.round((await place()).y))
      .toBe(Math.round(header.y + header.height + 8));
    const shown = await place();
    expect(Math.round(shown.x)).toBe(16);
    expect(Math.round(shown.x + shown.width)).toBe(screen.width - 16);
    expect(shown.y + shown.height).toBeLessThan(bar.y);
  } else {
    await expect
      .poll(async () => {
        const shown = await place();
        return [
          Math.round(screen.width - shown.x - shown.width),
          Math.round(screen.height - shown.y - shown.height),
        ];
      })
      .toEqual([16, 16]);
  }
});

test('on phones from 320 to 412 px the month’s title fits its slip and spent and received keep apart (F-026)', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'The desktop’s slip has room for the whole month');
  const response = await signUpThroughApi(page.request, newPerson('slip-fit'));
  expect(response.ok()).toBe(true);
  await addAccount(page, 'Mono black', 100_000, 'Bank');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date());
  const accounts = (await (await page.request.get('/api/accounts')).json()) as {
    accounts: { id: string }[];
  };
  const groups = (await (await page.request.get('/api/categories')).json()) as {
    groups: { kind: string; categories: { id: string }[] }[];
  };
  const firstOf = (kind: string) => groups.groups.find((g) => g.kind === kind)?.categories[0]?.id;
  // Wide figures, as a real month's: 25 707 ₴ spent, +42 000 ₴ received
  for (const [type, amount] of [
    ['Expense', 25_707],
    ['Income', 42_000],
  ] as const) {
    const added = await page.request.post('/api/transactions', {
      headers: await antiforgery(page.request),
      data: {
        type,
        date: today,
        note: null,
        accountId: accounts.accounts[0]?.id,
        categoryId: firstOf(type),
        amount,
      },
    });
    expect(added.ok()).toBe(true);
  }

  await page.goto('/transactions');
  const slip = page.getByRole('region', { name: en.transactions.totals.label });
  // Screen readers hear the whole month, also when the slip shows its short name
  const month =
    /^Period:\s*(January|February|March|April|May|June|July|August|September|October|November|December) \d{4}$/;
  const period = slip.getByRole('button', { name: month });
  const figures = slip.locator('dd');

  for (const width of [320, 360, 375, 390, 412]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(figures).toHaveCount(2);
    await expect(figures.last()).toHaveText(/42\s000/);
    // The title's text isn't cut with "…"
    await expect
      .poll(() =>
        period.evaluate((button) => {
          const text = Array.from(button.querySelectorAll('span')).find(
            (span) => getComputedStyle(span).textOverflow === 'ellipsis',
          );
          return text ? text.scrollWidth - text.clientWidth : Number.NaN;
        }),
      )
      .toBeLessThanOrEqual(0);
    // Each figure fits its place, and received starts after spent ends
    const [spent, received] = await figures.evaluateAll((dds) =>
      dds.map((dd) => ({
        overflow: dd.scrollWidth - dd.clientWidth,
        left: dd.getBoundingClientRect().left,
        right: dd.getBoundingClientRect().right,
      })),
    );
    expect(spent.overflow, `spent at ${String(width)} px`).toBeLessThanOrEqual(0);
    expect(received.overflow, `received at ${String(width)} px`).toBeLessThanOrEqual(0);
    expect(spent.right).toBeLessThan(received.left);
  }

  // Scrolled, the narrow slip at the top fits too: its month without the year, and its arrow back up whole (I-059).
  // A low screen, so that this short page scrolls
  const backUp = page.getByRole('button', { name: en.transactions.totals.backToTop });
  for (const width of [360, 375, 412]) {
    await page.setViewportSize({ width, height: 420 });
    await page.getByText(en.transactions.calendar.title).first().scrollIntoViewIfNeeded();
    await page.mouse.move(width / 2, 200);
    await page.mouse.wheel(0, 600);
    await expect(backUp).toBeInViewport({ ratio: 1 });
    await backUp.click();
    await expect(slip).toBeInViewport();
  }
});

test('on a low desktop window the category list opens above its button, and stays put while it is searched (B-042)', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'On the phone the list is a sheet');
  expect((await signUpThroughApi(page.request, newPerson('low-window'))).ok()).toBe(true);
  await addAccount(page, 'Cash', 5000, 'Cash');
  const form = en.transactions.form;
  const list = page.getByRole('dialog', { name: form.category, exact: true });
  const search = page.getByLabel(form.searchCategories);

  /** Opens the list in a window `height` px high: where it and its button are. */
  const openList = async (height: number) => {
    await page.setViewportSize({ width: 1280, height });
    await page.goto('/transactions');
    const dialog = await openAddForm(page, isMobile);
    const button = dialog.getByRole('button', { name: form.allCategories });
    await button.click();
    await expect(list.getByRole('button', { name: 'Rent', exact: true })).toBeInViewport({
      ratio: 1,
    });
    const [listBox, buttonBox] = [await list.boundingBox(), await button.boundingBox()];
    if (!listBox || !buttonBox) throw new Error('no list');
    return { dialog, listBox, buttonBox };
  };

  // Room under the button: the list opens there, as tall as it gets
  const high = await openList(1080);
  expect(high.listBox.y).toBeGreaterThan(high.buttonBox.y + high.buttonBox.height);

  // No room under it: above, just as tall
  const { dialog, listBox, buttonBox } = await openList(720);
  expect(listBox.y + listBox.height).toBeLessThan(buttonBox.y);
  expect(Math.abs(listBox.height - high.listBox.height)).toBeLessThanOrEqual(1);

  // Fewer rows don't move the search
  const searchTop = (await search.boundingBox())?.y;
  await search.fill('rent');
  await expect(list.getByRole('button', { name: 'Bills', exact: true })).toBeHidden();
  expect((await search.boundingBox())?.y).toBe(searchTop);
  await list.getByRole('button', { name: 'Rent', exact: true }).click();
  await expect(dialog.getByRole('radio', { name: 'Rent' })).toBeChecked();
});
