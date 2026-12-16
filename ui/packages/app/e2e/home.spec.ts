import { test, expect, type Page } from '@playwright/test';
import { operator, stubOrca } from './journeys/orca';

const member = { ...operator, role: 'member' };

async function home(page: Page, user: typeof operator, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await stubOrca(page, { user });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Your apps' })).toBeVisible();
}

for (const [who, user] of [
  ['member', member],
  ['admin', operator],
] as const) {
  test.describe(`Home for a ${who}`, () => {
    test('greets by name and has no stats', async ({ page }) => {
      await home(page, user, 1440);
      await expect(
        page.getByRole('heading', { level: 1, name: `Hi, ${user.username}` }),
      ).toBeVisible();
      const main = page.getByRole('main');
      for (const stat of ['Unread', 'Playing now', 'Library', 'streams', 'Your services'])
        await expect(main.getByText(stat, { exact: true })).toHaveCount(0);
      await expect(main.locator('.tile, [class*="tile"]')).toHaveCount(0);
    });

    test('every link has a name', async ({ page }) => {
      await home(page, user, 1440);
      for (const link of await page.getByRole('main').getByRole('link').all())
        expect((await link.textContent())?.trim()).not.toBe('');
    });

    test('Tab reaches every app and action in order', async ({ page }) => {
      await home(page, user, 1440);
      const links = page.getByRole('main').locator('a, summary');
      const count = await links.count();
      await links.first().focus();
      for (let i = 1; i < count; i += 1) {
        await page.keyboard.press('Tab');
        await expect(links.nth(i)).toBeFocused();
      }
    });

    for (const width of [320, 390, 1000, 1440])
      test(`nothing overflows at ${String(width)}px`, async ({ page }) => {
        await home(page, user, width);
        const { scroll, client } = await page.evaluate(() => ({
          scroll: document.documentElement.scrollWidth,
          client: document.documentElement.clientWidth,
        }));
        expect(scroll).toBeLessThanOrEqual(client);
        for (const link of await page.getByRole('main').locator('.app, .action').all()) {
          const box = await link.boundingBox();
          expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
        }
      });
  });
}

test('an admin gets one small Admin row; a member does not', async ({ page }) => {
  await home(page, operator, 1440);
  const admin = page.getByRole('navigation', { name: 'Admin' });
  await expect(admin.getByRole('link')).toHaveText(['Dashboard', 'Systems']);
  await home(page, member, 1440);
  await expect(page.getByRole('navigation', { name: 'Admin' })).toHaveCount(0);
});

test('with nothing to open, Home says what to do', async ({ page }) => {
  await stubOrca(
    page,
    { user: member },
    { '/api/v1/media.list': () => ({ json: { providers: [] } }) },
  );
  await page.goto('/');
  await expect(page.getByText("There's nothing to open yet.")).toBeVisible();
  await expect(page.getByRole('link', { name: 'make a request' })).toHaveAttribute(
    'href',
    '/requests',
  );
});

test('an admin sees each app as a link named for what it is', async ({ page }) => {
  await home(page, operator, 1440);
  const apps = page.getByRole('main').locator('.apps').getByRole('link');
  await expect(apps).toHaveCount(3);
  await expect(apps.nth(0)).toHaveAccessibleName(/^Plex Watch movies and TV shows/);
  await expect(apps.nth(0)).toHaveAttribute('href', /^http/);
});

test('a member sees no app tiles or server addresses until orca lists their apps', async ({
  page,
}) => {
  const asked: string[] = [];
  page.on('request', r => asked.push(new URL(r.url()).pathname));
  await home(page, member, 1440);
  await expect(page.getByRole('main').locator('.apps')).toHaveCount(0);
  await expect(page.getByText("There's nothing to open yet.")).toBeVisible();
  await expect(page.getByText(/^Ask your admin to give you access/)).toBeVisible();
  await page.waitForTimeout(300);
  for (const admin of ['/api/v1/media.list', '/api/v1/plugin.list', '/api/v1/system.list'])
    expect(asked).not.toContain(admin);
  expect(await page.getByRole('main').innerText()).not.toMatch(/192\.0\.2/);
});

test('in privacy mode the app tiles are not links', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('orca-privacy', 'on');
  });
  await home(page, operator, 1440);
  await expect(page.getByRole('main').locator('.apps .app')).toHaveCount(3);
  await expect(page.getByRole('main').locator('.apps a')).toHaveCount(0);
});
