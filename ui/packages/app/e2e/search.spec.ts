import { test, expect, type Page } from '@playwright/test';
import { mockOrca, operator } from './journeys/mock';

const searchInput = (page: Page) =>
  page.getByRole('dialog', { name: 'Command palette' }).getByRole('searchbox');

test.describe('Search', () => {
  test.beforeEach(async ({ page }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Search', exact: true })).toBeVisible();
  });

  test('/ keyboard shortcut focuses search input', async ({ page }) => {
    await page.keyboard.press('/');
    await expect(searchInput(page)).toBeFocused();
  });

  test('⌘K opens search and toggles it closed', async ({ page }) => {
    await page.keyboard.press('ControlOrMeta+k');
    await expect(searchInput(page)).toBeFocused();
    await page.keyboard.press('ControlOrMeta+k');
    await expect(searchInput(page)).toHaveCount(0);
  });

  test('the top-bar search button opens search and Escape closes it', async ({ page }) => {
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Command palette' });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });

  test('typing / in a field does not open search', async ({ page }) => {
    await page.keyboard.press('/');
    await searchInput(page).pressSequentially('a/b');
    await expect(searchInput(page)).toHaveValue('a/b');
  });

  test('on a phone search is a bar at the bottom', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('banner').getByRole('button', { name: 'Search', exact: true })).toBeHidden();
    const button = page.getByRole('button', { name: 'Search', exact: true });
    await expect(button).toBeVisible();
    const box = await button.boundingBox();
    expect(box?.y).toBeGreaterThan(844 - 140);
    await button.click();
    await expect(searchInput(page)).toBeFocused();
  });

  test('a query filters pages and Enter navigates', async ({ page }) => {
    await page.keyboard.press('/');
    await searchInput(page).fill('topo');
    await expect(page.getByRole('button', { name: /Topology/ })).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/topology$/);
    await expect(searchInput(page)).toHaveCount(0);
  });

  test('typing resets the highlight and ArrowDown on no results is safe', async ({ page }) => {
    await page.keyboard.press('/');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await searchInput(page).pressSequentially('zzzz');
    await page.keyboard.press('ArrowDown');
    await searchInput(page).fill('');
    await searchInput(page).pressSequentially('net');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/network$/);
  });

  test('the palette leaves the header visible', async ({ page }) => {
    await page.keyboard.press('/');
    await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeVisible();
    const hit = await page.evaluate(() => {
      const b = document.querySelector('header.topbar');
      const r = b?.getBoundingClientRect();
      const el = r ? document.elementFromPoint(r.right - 20, r.top + r.height / 2) : null;
      return b?.contains(el) ?? false;
    });
    expect(hit).toBe(true);
  });
});
