import { test, expect, type Page } from '@playwright/test';
import { mockOrca, operator } from './journeys/mock';

const field = (page: Page) =>
  page.getByRole('combobox', { name: 'Search' }).locator('visible=true');
const results = (page: Page) => page.getByRole('listbox', { name: 'Search results' });

async function signedIn(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await mockOrca(page, { user: operator });
  await page.goto('/');
  await expect(field(page)).toBeVisible();
}

for (const width of [390, 1000, 1440])
  test.describe(`Search at ${String(width)}px`, () => {
    test.beforeEach(async ({ page }) => {
      await signedIn(page, width);
    });

    test('/ focuses the field and opens results without a scrim', async ({ page }) => {
      await page.keyboard.press('/');
      await expect(field(page)).toBeFocused();
      await expect(results(page)).toBeVisible();
      await expect(page.getByRole('dialog', { name: 'Command palette' })).toHaveCount(0);
      const dimmed = await page.evaluate(() =>
        [...document.querySelectorAll('body *')].some(el => {
          const s = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return (
            s.position === 'fixed' &&
            r.width >= window.innerWidth &&
            r.height >= window.innerHeight * 0.8 &&
            s.backgroundColor !== 'rgba(0, 0, 0, 0)'
          );
        }),
      );
      expect(dimmed).toBe(false);
    });

    test('the results sit against the field', async ({ page }) => {
      await field(page).click();
      await expect(results(page)).toBeVisible();
      const f = await page.locator('.search.open .field').boundingBox();
      const r = await page.locator('.search.open .results').boundingBox();
      if (width < 768)
        expect(Math.abs((r?.y ?? 0) + (r?.height ?? 0) - (f?.y ?? 0))).toBeLessThanOrEqual(1);
      else expect(Math.abs((r?.y ?? 0) - ((f?.y ?? 0) + (f?.height ?? 0)))).toBeLessThanOrEqual(1);
    });

    test('the page stays usable while search is open', async ({ page }) => {
      await field(page).click();
      await expect(results(page)).toBeVisible();
      await page
        .getByRole('banner')
        .getByRole('button', { name: /^Notifications/ })
        .click();
      await expect(page.getByRole('dialog', { name: 'Notifications' })).toBeVisible();
      await expect(results(page)).toHaveCount(0);
    });

    test('Escape collapses it and returns focus', async ({ page }) => {
      await page.getByRole('main').click({ position: { x: 5, y: 5 } });
      await page.keyboard.press('/');
      await expect(results(page)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(results(page)).toHaveCount(0);
      await expect(field(page)).not.toBeFocused();
    });

    test('a query filters, arrows move and Enter navigates', async ({ page }) => {
      await page.keyboard.press('/');
      await field(page).fill('net');
      await expect(results(page).getByRole('option', { name: /Network/ })).toBeVisible();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/\/network$/);
      await expect(results(page)).toHaveCount(0);
    });

    test('results are grouped and include systems', async ({ page }) => {
      await page.keyboard.press('/');
      await field(page).fill('nas');
      await expect(results(page).getByText('Systems', { exact: true })).toBeVisible();
      await expect(results(page).getByRole('option', { name: /nas-1/ })).toBeVisible();
    });

    test('nothing overflows with results open', async ({ page }) => {
      await page.keyboard.press('/');
      await expect(results(page)).toBeVisible();
      const { scroll, client } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(scroll).toBeLessThanOrEqual(client);
    });
  });

test('Ctrl K toggles search', async ({ page }) => {
  await signedIn(page, 1440);
  await page.keyboard.press('ControlOrMeta+k');
  await expect(results(page)).toBeVisible();
  await page.keyboard.press('ControlOrMeta+k');
  await expect(results(page)).toHaveCount(0);
});

test('typing / inside the field types a slash', async ({ page }) => {
  await signedIn(page, 1440);
  await page.keyboard.press('/');
  await field(page).pressSequentially('a/b');
  await expect(field(page)).toHaveValue('a/b');
});

test('Home has no search of its own', async ({ page }) => {
  await signedIn(page, 1440);
  await expect(page.getByRole('main').getByRole('combobox')).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('searchbox')).toHaveCount(0);
});
