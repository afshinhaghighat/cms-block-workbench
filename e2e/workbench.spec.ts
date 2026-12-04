import { expect, test, type Page } from '@playwright/test';

const workbench = (page: Page) => page.locator('.wb');
const phone = (page: Page) => page.locator('.wb-device--mobile .wb-device__screen');
const desktop = (page: Page) => page.locator('.wb-device--desktop .wb-device__screen');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
});

test('page loads without console errors or horizontal scroll', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('./');
  await expect(page.locator('.landing h1').first()).toContainText('Proof every block');
  await expect(workbench(page)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('acceptance: long German title and missing image render immediately at both widths', async ({ page }) => {
  await page.goto('./?fixture=long-german-title#workbench');
  for (const frame of [phone(page), desktop(page)]) {
    await expect(frame.locator('.cbw-hero__title')).toContainText('Donaudampfschifffahrtsgesellschaftskapitänsmütze');
    await expect(frame.locator('[data-media-state="missing"]').first()).toContainText('Image missing');
    // Nothing in the page may be wider than the frame it renders in.
    const overflow = await frame.evaluate((el) => {
      const page = el.querySelector('.cbw-page')!;
      return page.scrollWidth - page.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(0);
  }
  await expect(page.locator('.wb-diag__item').filter({ hasText: 'content/long-word' }).first()).toBeVisible();
});

test('acceptance: unknown block shows a fallback while neighbours render', async ({ page }) => {
  await page.goto('./?fixture=unknown-block#workbench');
  const frame = phone(page);
  await expect(frame.locator('.cbw-slot')).toHaveCount(6);
  await expect(frame.locator('.cbw-fallback--unknown')).toHaveCount(3);
  await expect(frame.locator('.cbw-fallback--unknown').nth(1)).toContainText('Did you mean “callout”?');
  await expect(frame.getByText('Upgrading is automatic')).toBeVisible();

  await page.getByRole('button', { name: 'Published view' }).click();
  await expect(frame.locator('.cbw-fallback')).toHaveCount(0);
  await expect(frame.locator('.cbw-slot')).toHaveCount(3);
});

test('editing JSON updates diagnostics and previews live', async ({ page }) => {
  await page.goto('./?fixture=minimal#workbench');
  await expect(page.locator('.wb-empty--ok')).toBeVisible();
  const editor = page.getByLabel('Fixture JSON');
  await editor.fill('{\n  "version": 2,\n  "blocks": [\n    { "type": "callout", "id": "a", "title": "Hi" },\n  ]\n}');
  await expect(page.locator('.wb-diag__item').first()).toContainText('line 5, column 3');
  await expect(phone(page).locator('.cbw-fallback--document')).toBeVisible();

  await editor.fill('{ "version": 2, "blocks": [ { "type": "callout", "id": "a", "title": "Fixed", "tone": "success" } ] }');
  await expect(phone(page).locator('.cbw-callout--success')).toContainText('Fixed');
  await expect(page.locator('.wb-empty--ok')).toBeVisible();
});

test('stress tools and the insert menu change the document', async ({ page }) => {
  await page.goto('./?fixture=editorial-landing#workbench');
  await page.getByRole('button', { name: 'Remove all images' }).click();
  await expect(phone(page).locator('[data-media-state="missing"]')).toHaveCount(4);
  await page.getByRole('button', { name: 'Insert unknown block' }).click();
  await expect(phone(page).locator('.cbw-fallback--unknown')).toHaveCount(1);
  await page.getByRole('button', { name: '+ Insert' }).click();
  await page.getByRole('menuitem', { name: /Callout/ }).click();
  await expect(page.getByRole('tab', { name: /Blocks/ })).toContainText('6');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(phone(page).locator('[data-media-state="missing"]')).toHaveCount(0);
});

test('clicking a diagnostic selects the block in both previews', async ({ page }) => {
  await page.goto('./?fixture=malformed-content#workbench');
  await page.locator('.wb-diag__item').filter({ hasText: 'columns' }).click();
  await expect(phone(page).locator('.cbw-slot--selected')).toHaveAttribute('data-block-index', '2');
  await expect(desktop(page).locator('.cbw-slot--selected')).toHaveAttribute('data-block-index', '2');
});

test('legacy v1 fixture is migrated and rendered', async ({ page }) => {
  await page.goto('./?fixture=legacy-landing#workbench');
  await expect(page.locator('.wb-diag__item').first()).toContainText('Upgraded from version 1 to 2');
  await expect(phone(page).locator('.cbw-hero img')).toHaveAttribute('alt', 'A printing press');
});

test('storybook is published next to the site', async ({ page }) => {
  const res = await page.request.get('./storybook/index.json');
  expect(res.ok()).toBe(true);
});

test('docs and case study pages are published', async ({ page }) => {
  await page.goto('./docs/');
  await expect(page.getByRole('heading', { name: 'Register a new block' })).toBeVisible();
  await page.goto('./case-study/');
  await expect(page.getByRole('heading', { name: 'Initial constraints' })).toBeVisible();
});
