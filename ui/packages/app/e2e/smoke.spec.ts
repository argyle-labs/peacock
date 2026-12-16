import { test, expect } from '@playwright/test';
import { mockOrca, operator } from './journeys/mock';

test.describe('Smoke', () => {
  test.beforeEach(async ({ page }) => {
    await mockOrca(page, { user: operator });
  });

  test('home page loads', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/orca/i);
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Main', exact: true })).toBeVisible();
  });

  test('every admin page renders without an error', async ({ page }) => {
    for (const path of ['/dashboard', '/topology', '/network', '/media', '/systems']) {
      await page.goto(path);
      await expect(page.getByRole('navigation', { name: 'Admin', exact: true })).toBeVisible();
      await expect(page.getByRole('main')).not.toContainText(
        /no journey mock|Something went wrong/,
      );
    }
  });
});
