import { expect, type Page } from '@playwright/test';
import en from '../src/shared/i18n/locales/en.json' with { type: 'json' };

/** The daily pages, in the sidebar's list (I-058); the phone's tab bar has the first three. */
const DAILY = ['transactions', 'budget', 'accounts', 'jars', 'reports', 'taxes'] as const;
const IN_TABS: readonly string[] = DAILY.slice(0, 3);

/**
 * A page of the menu: a daily one or a setup one (Categories, Family, People, Settings), which is in the menu under
 * your name on the desktop and under More on the phone (I-058).
 */
export type PageId = (typeof DAILY)[number] | 'categories' | 'family' | 'people' | 'settings';

/** Skips the onboarding guide (F-041), which someone who signed up on the page meets; the server knows once it's done. */
export async function skipGuide(page: Page) {
  const ended = page.waitForResponse('**/api/me/guide/end');
  await page.getByRole('button', { name: en.guide.skip, exact: true }).click();
  expect((await ended).ok()).toBe(true);
}

/** The sidebar's row with your name: it opens the theme switch, the setup pages and Sign out (I-058). */
export const nameRow = (page: Page) =>
  page
    .getByRole('complementary', { name: en.shell.sidebar })
    .locator('button[aria-haspopup="menu"]');

/** Opens the menu under your name on the desktop, or More on the phone; gives back the menu or the sheet. */
export async function openMenu(page: Page, isMobile: boolean) {
  if (isMobile) {
    await page.getByRole('button', { name: en.nav.more, exact: true }).click();
    const sheet = page.getByRole('dialog', { name: en.nav.more });
    await expect(sheet).toBeVisible();
    return sheet;
  }
  await nameRow(page).click();
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  return menu;
}

/**
 * Opens a page the way a person would: on the desktop a daily page from the sidebar's list, a setup page from the
 * menu under your name; on the phone from the tab bar or More.
 */
export async function openSection(page: Page, id: PageId, isMobile: boolean) {
  const name = en.nav[id];
  const inList = isMobile ? IN_TABS.includes(id) : (DAILY as readonly string[]).includes(id);
  if (inList) {
    await page.getByRole('navigation', { name: en.nav.main }).getByRole('link', { name }).click();
  } else {
    const menu = await openMenu(page, isMobile);
    await menu.getByRole(isMobile ? 'link' : 'menuitem', { name, exact: true }).click();
  }
}

/** Signs out from More on the phone or the menu under your name on the desktop. */
export async function signOut(page: Page, isMobile: boolean) {
  const menu = await openMenu(page, isMobile);
  // Nobody is signed in (204), and the next sign-in's antiforgery token has come: one sent before it is refused
  const signedOut = page.waitForResponse(
    (response) => response.url().endsWith('/api/auth/me') && response.status() === 204,
  );
  await menu.getByRole(isMobile ? 'button' : 'menuitem', { name: en.shell.signOut }).click();
  await signedOut;
}
