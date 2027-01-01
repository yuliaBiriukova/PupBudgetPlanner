import { expect, request as playwrightRequest, test, type Page } from '@playwright/test';
import en from '../src/shared/i18n/locales/en.json' with { type: 'json' };
import { antiforgery, BASE_URL, newInviteToken, newPerson, signUpThroughApi } from './auth.ts';
import { skipGuide } from './nav.ts';

// These tests are about someone who has just signed up
test.use({ storageState: { cookies: [], origins: [] } });

/** Creates an account on the invite page, as a new person does. */
async function signUpOnThePage(page: Page, token: string, tag: string) {
  const person = newPerson(tag);
  await page.goto(`/invite/${token}`);
  await page.getByLabel(en.auth.fields.name).fill(person.displayName);
  await page.getByLabel(en.auth.fields.email).fill(person.email);
  await page.getByLabel(en.auth.fields.password, { exact: true }).fill(person.password);
  await page.getByLabel(en.auth.fields.confirmPassword).fill(person.password);
  await page.getByRole('button', { name: en.auth.createAccount, exact: true }).click();
}

const guidePage = (page: Page, title: string) => page.getByRole('dialog', { name: title });
const next = (page: Page) => page.getByRole('button', { name: en.guide.next, exact: true });

test('a new person goes through the guide to the form for the first account', async ({ page }) => {
  await signUpOnThePage(page, await newInviteToken(), 'guide');

  await expect(guidePage(page, en.guide.accounts.title)).toBeVisible();
  await expect(page.getByText('1 of 4')).toBeVisible();
  for (const title of [
    en.guide.transactions.title,
    en.guide.budget.title,
    en.guide.reports.title,
  ]) {
    await next(page).click();
    await expect(guidePage(page, title)).toBeVisible();
  }
  await page.getByRole('button', { name: en.guide.addAccount }).click();

  const form = page.getByRole('dialog', { name: en.accounts.form.newTitle });
  await expect(form).toBeVisible();
  await expect(page).toHaveURL(/\/accounts$/);

  // Neither the guide nor the form comes back
  await page.reload();
  await expect(page.getByRole('heading', { name: en.accounts.empty.title })).toBeVisible();
  await expect(form).toHaveCount(0);
  await expect(guidePage(page, en.guide.accounts.title)).toHaveCount(0);
});

test('the guide skipped stays away after a reload', async ({ page }) => {
  await signUpOnThePage(page, await newInviteToken(), 'guide-skip');
  await expect(guidePage(page, en.guide.accounts.title)).toBeVisible();

  await skipGuide(page);
  await page.reload();

  await expect(page.getByRole('heading', { level: 1, name: en.nav.transactions })).toBeVisible();
  await expect(guidePage(page, en.guide.accounts.title)).toHaveCount(0);
});

test('someone who joins a family also sees what the family sees, and Back ends the guide', async ({
  page,
}) => {
  const owner = await playwrightRequest.newContext({ baseURL: BASE_URL });
  let token: string;
  try {
    expect((await signUpThroughApi(owner, newPerson('guide-owner'))).ok()).toBe(true);
    const family = await owner.post('/api/family', {
      headers: await antiforgery(owner),
      data: { name: 'E2E Guide' },
    });
    expect(family.ok()).toBe(true);
    const link = await owner.post('/api/family/invitations', {
      headers: await antiforgery(owner),
      data: { note: 'E2E guide' },
    });
    expect(link.ok()).toBe(true);
    token = ((await link.json()) as { token: string }).token;
  } finally {
    await owner.dispose();
  }

  await signUpOnThePage(page, token, 'guide-family');
  await expect(page.getByText('1 of 5')).toBeVisible();
  for (let i = 0; i < 4; i++) await next(page).click();
  await expect(guidePage(page, en.guide.family.title)).toBeVisible();

  const ended = page.waitForResponse('**/api/me/guide/end');
  await page.goBack();
  expect((await ended).ok()).toBe(true);

  await expect(page.getByRole('heading', { level: 1, name: en.nav.family })).toBeVisible();
  await expect(page).toHaveURL(/\/family$/);
  await expect(guidePage(page, en.guide.family.title)).toHaveCount(0);
});
