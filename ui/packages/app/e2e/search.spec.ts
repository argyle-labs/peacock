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

  test('the floating search button opens search and Escape closes it', async ({ page }) => {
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

  test('a query filters pages and Enter navigates', async ({ page }) => {
    await page.keyboard.press('/');
    await searchInput(page).fill('topo');
    await expect(page.getByRole('button', { name: /Topology/ })).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/topology$/);
    await expect(searchInput(page)).toHaveCount(0);
  });
});
