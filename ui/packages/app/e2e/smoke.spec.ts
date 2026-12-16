import { test, expect } from '@playwright/test';
import { stubOrca, operator } from './journeys/orca';

test.describe('Smoke', () => {
  test.beforeEach(async ({ page }) => {
    await stubOrca(page, { user: operator });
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
      await expect(page.getByRole('navigation', { name: 'Main', exact: true })).toBeVisible();
      await expect(page.getByRole('main')).not.toContainText(
        /no journey mock|Something went wrong/,
      );
    }
  });
});

for (const width of [1000, 1440])
  test(`at ${String(width)}px the Fleet card spans the content width`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await stubOrca(page, { user: operator });
    await page.goto('/dashboard');
    const fleet = page.getByRole('region', { name: 'Fleet' });
    await expect(fleet).toBeVisible();
    const content = await page.evaluate(() => {
      const main = document.querySelector('main');
      if (!main) return 0;
      const s = getComputedStyle(main);
      return main.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    });
    const box = await fleet.boundingBox();
    expect(Math.abs((box?.width ?? 0) - content)).toBeLessThanOrEqual(1);
  });
