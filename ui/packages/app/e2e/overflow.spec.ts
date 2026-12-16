import { expect, test } from '@playwright/test';
import { stubOrca, operator } from './journeys/orca';

const ROUTES = [
  '/',
  '/media',
  '/requests',
  '/dashboard',
  '/topology',
  '/network',
  '/systems',
  '/account/password',
];

test.describe('No horizontal overflow', () => {
  for (const width of [390, 1000, 1280, 1920])
    for (const privacy of [false, true])
      test(`${width}px with privacy ${privacy ? 'on' : 'off'}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await stubOrca(page, { user: { ...operator, role: 'super-admin' } });
        if (privacy)
          await page.addInitScript(() => {
            localStorage.setItem('orca-privacy', 'on');
          });
        for (const path of ROUTES) {
          await page.goto(path);
          await expect(page.getByRole('banner')).toBeVisible();
          if (privacy) await expect(page.getByRole('button', { name: 'Turn off' })).toBeVisible();
          const { scroll, client } = await page.evaluate(() => ({
            scroll: document.documentElement.scrollWidth,
            client: document.documentElement.clientWidth,
          }));
          expect(scroll, path).toBeLessThanOrEqual(client);
          const header = await page.getByRole('banner').boundingBox();
          expect(header?.width, path).toBe(client);
          if (width >= 768) {
            const sidebar = await page
              .getByRole('navigation', { name: 'Main', exact: true })
              .boundingBox();
            expect(sidebar?.y, path).toBeGreaterThanOrEqual(
              (header?.y ?? 0) + (header?.height ?? 0),
            );
          }
        }
      });
});
