import { expect, test } from '@playwright/test';
import en from '../src/shared/i18n/locales/en.json' with { type: 'json' };
import { openAddForm, phoneAdd, sidebarAdd, type AddType } from './add.ts';
import { nameRow, openMenu, openSection, type PageId } from './nav.ts';

/** Pages from the list and the tab bar, from More, and from the menu under your name (I-058). */
const SECTIONS: readonly PageId[] = [
  'accounts',
  'reports',
  'categories',
  'family',
  'settings',
  'transactions',
];

test('navigates between all sections', async ({ page, isMobile }) => {
  await page.goto('/transactions');

  for (const id of SECTIONS) {
    await openSection(page, id, isMobile);

    await expect(page).toHaveURL(new RegExp(`/${id}$`));
    await expect(page.getByRole('heading', { level: 1, name: en.nav[id] })).toBeVisible();
  }
});

test('adding a transaction is at hand on every page: the sidebar’s Add, the phone’s + and its three', async ({
  page,
  isMobile,
}) => {
  await page.goto('/transactions');
  const types: readonly AddType[] = ['Expense', 'Income', 'Transfer'];

  for (const [i, id] of SECTIONS.entries()) {
    await openSection(page, id, isMobile);
    // On the phone the + floats in sight on every page (I-030); each page tries one of the three
    if (isMobile) await expect(phoneAdd(page)).toBeInViewport({ ratio: 1 });
    const type = isMobile ? (types[i % types.length] ?? 'Expense') : 'Expense';

    // The quick-add form (F-018) opens on the type: the desktop's on an expense
    const dialog = await openAddForm(page, isMobile, type);
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  }
});

test('on the phone the + opens ⇄ + − over the dimmed page and folds them; the last row scrolls clear of it', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'The floating + is the phone’s; the desktop has the sidebar’s Add');
  await page.goto('/reports');
  await expect(page.getByRole('heading', { level: 1, name: en.nav.reports })).toBeVisible();
  // The + by its place, as its name turns from Add a transaction into Close
  const add = page.locator('button[aria-expanded]').and(
    page.getByRole('button', {
      name: new RegExp(`^(${en.shell.openAdd}|${en.shell.closeAdd})$`),
    }),
  );
  const expense = page.getByRole('button', { name: en.transactions.add.Expense, exact: true });

  // Expense nearest to the +, Transfer at the top; the + turns into ×
  await add.click();
  await expect(add).toHaveAccessibleName(en.shell.closeAdd);
  const tops: number[] = [];
  for (const type of ['Transfer', 'Income', 'Expense'] as const) {
    const box = await page
      .getByRole('button', { name: en.transactions.add[type], exact: true })
      .boundingBox();
    tops.push(box?.y ?? 0);
  }
  const plus = await add.boundingBox();
  const order = [...tops, plus?.y ?? 0];
  expect(order).toEqual([...order].sort((a, b) => a - b));

  // ×, Escape and a tap on the dimmed page fold them
  // Each time open first, so a closed menu means it folded, not that it hadn't opened yet (I-033)
  await add.click();
  await expect(expense).toBeHidden();
  await phoneAdd(page).click();
  await expect(expense).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(expense).toBeHidden();
  await phoneAdd(page).click();
  await expect(expense).toBeVisible();
  await page.mouse.click(40, 200);
  await expect(expense).toBeHidden();
  await expect(page).toHaveURL(/\/reports$/);

  // Back leaves the page with the three open: they add no step to the history (owner, 2026-11-09)
  await openSection(page, 'accounts', isMobile);
  await phoneAdd(page).click();
  await expect(expense).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/reports$/);
  await expect(expense).toBeHidden();

  // At the end of the page its last row is above the + (the page has room under it)
  const main = page.locator('main');
  await main.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  const lastBottom = await main.evaluate((element) =>
    Math.max(
      ...Array.from(element.querySelectorAll('*'), (child) => child.getBoundingClientRect().bottom),
    ),
  );
  const plusTop = (await phoneAdd(page).boundingBox())?.y ?? 0;
  expect(lastBottom).toBeLessThanOrEqual(plusTop);
});

test('on the phone, More and Add are sheets at the bottom, each as tall as its content', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Sheets are the phone layout; the desktop uses the sidebar and a dialog');
  await page.goto('/transactions');
  const screenHeight = page.viewportSize()?.height ?? 0;

  for (const [button, sheet] of [
    [en.nav.more, en.nav.more],
    [en.shell.addTransaction, en.transactions.add.Expense],
  ] as const) {
    if (button === en.nav.more) await page.getByRole('button', { name: button }).click();
    else await openAddForm(page, isMobile);
    const dialog = page.getByRole('dialog', { name: sheet });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCSS('border-radius', '24px 24px 0px 0px');
    await expect(async () => {
      const box = await dialog.boundingBox();
      expect(box && Math.round(box.y + box.height)).toBe(screenHeight);
      // Add is no longer a set 90 % of the screen (I-029): this person has no account yet, so it holds only the
      // "Add an account first" message, and More its eight rows and two lines (I-058); both well short of the old height
      // (sheets.spec.ts has the form with its fields)
      expect(box?.height ?? screenHeight).toBeLessThan(screenHeight * 0.6);
    }).toPass();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  }
});

test('the desktop sidebar collapses to a rail and expands from the logo', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The sidebar is a desktop layout');
  await page.goto('/transactions');
  const handle = page.getByRole('separator', { name: en.shell.resizeSidebar });

  await page.getByRole('button', { name: en.shell.collapseSidebar }).click();
  await expect(handle).toHaveAttribute('aria-valuetext', en.shell.collapsed);
  await expect(page.locator('aside')).toHaveCSS('width', '72px');
  // In the rail only the icons are left (Add and the six daily pages, I-058): each keeps its full size, centred on the rail
  const icons = await page.locator('aside nav svg').or(sidebarAdd(page).locator('svg')).all();
  expect(icons).toHaveLength(7);
  for (const icon of icons) {
    const box = await icon.boundingBox();
    expect(
      box && { width: Math.round(box.width), centre: Math.round(box.x + box.width / 2) },
    ).toEqual({
      width: 20,
      centre: 36,
    });
  }

  await page.getByRole('button', { name: en.shell.expandSidebar }).click();
  await expect(handle).not.toHaveAttribute('aria-valuetext', en.shell.collapsed);
  await expect(page.locator('aside')).toHaveCSS('width', '248px');
});

test('the light and dark mode switch works', async ({ page, isMobile }) => {
  await page.goto('/transactions');
  const html = page.locator('html');
  const before = await html.getAttribute('data-mantine-color-scheme');
  const switchTo = before === 'dark' ? en.colorScheme.switchToLight : en.colorScheme.switchToDark;

  // The phone's top bar has the button; on the desktop it is the menu under your name (I-058)
  if (isMobile) await page.getByRole('button', { name: switchTo }).click();
  else
    await (
      await openMenu(page, isMobile)
    )
      .getByRole('menuitem', { name: new RegExp(`^${en.shell.darkTheme}`) })
      .click();

  await expect(html).toHaveAttribute(
    'data-mantine-color-scheme',
    before === 'dark' ? 'light' : 'dark',
  );
});

test('your name opens a panel over the list: the theme, the setup pages and Sign out, in the list’s look (I-058)', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The phone has no sidebar');
  await page.goto('/transactions');
  const name = nameRow(page);
  await expect(name).toHaveAttribute('aria-expanded', 'false');
  const arrow = name.locator('svg');
  await expect(arrow).toHaveCSS('transform', 'none');

  await name.click();
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  await expect(name).toHaveAttribute('aria-expanded', 'true');
  // The arrow turns down
  await expect(arrow).not.toHaveCSS('transform', 'none');

  // Over the list, as wide as your name's row; its rows as tall as the list's, their icons on the list's axis
  const [row, panel, listIcon] = await Promise.all([
    name.boundingBox(),
    menu.boundingBox(),
    page.getByRole('navigation', { name: en.nav.main }).locator('svg').first().boundingBox(),
  ]);
  expect(panel && row && Math.round(panel.width)).toBe(row && Math.round(row.width));
  expect(panel && row && panel.y + panel.height).toBeLessThanOrEqual(row?.y ?? 0);
  const items = await menu.getByRole('menuitem').all();
  expect(items).toHaveLength(5);
  for (const item of items) {
    const [box, icon] = await Promise.all([
      item.boundingBox(),
      item.locator('svg').first().boundingBox(),
    ]);
    expect(Math.round(box?.height ?? 0)).toBe(40);
    // Within the panel's 1 px border of the list's icons
    const centre = (box: { x: number; width: number } | null) =>
      (box?.x ?? 0) + (box?.width ?? 0) / 2;
    expect(Math.abs(centre(icon) - centre(listIcon))).toBeLessThanOrEqual(1.5);
  }

  // The theme switches and the panel stays open
  const html = page.locator('html');
  const before = await html.getAttribute('data-mantine-color-scheme');
  await menu.getByRole('menuitem', { name: new RegExp(`^${en.shell.darkTheme}`) }).click();
  await expect(html).not.toHaveAttribute('data-mantine-color-scheme', before ?? '');
  await expect(menu).toBeVisible();

  // Escape closes it
  await page.keyboard.press('Escape');
  await expect(name).toHaveAttribute('aria-expanded', 'false');
  await expect(menu).toBeHidden();
});
