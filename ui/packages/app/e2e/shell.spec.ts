import { expect, test } from '@playwright/test';
import { stubOrca, operator } from './journeys/orca';

const member = { ...operator, role: 'member', username: 'sam' };
const EVERYONE = ['Home', 'Media', 'Requests'];
const ADMIN_ONLY = ['Dashboard', 'Topology', 'Network', 'Systems'];

test.describe('App shell', () => {
  for (const role of ['super-admin', 'admin'])
    test(`a ${role} sees every page in one nav`, async ({ page }) => {
      await stubOrca(page, { user: { ...operator, role } });
      await page.goto('/');
      const main = page.getByRole('navigation', { name: 'Main', exact: true });
      await expect(main.getByRole('link')).toHaveText([...EVERYONE, ...ADMIN_ONLY]);
      await expect(page.getByRole('switch', { name: 'Privacy', exact: true })).toBeVisible();
    });

  for (const role of ['member', 'read'])
    test(`a ${role} sees only Home, Media and Requests`, async ({ page }) => {
      await stubOrca(page, { user: { ...operator, role } });
      await page.goto('/');
      const main = page.getByRole('navigation', { name: 'Main', exact: true });
      await expect(main.getByRole('link')).toHaveText(EVERYONE);
      await expect(page.getByRole('switch', { name: 'Privacy', exact: true })).toHaveCount(0);
    });

  test('the header carries no brand and no role badge', async ({ page }) => {
    await stubOrca(page, { user: operator });
    await page.goto('/');
    const banner = page.getByRole('banner');
    await expect(banner.getByText('peacock')).toHaveCount(0);
    await expect(banner.locator('img')).toHaveCount(0);
    await expect(banner.getByText('admin', { exact: true })).toHaveCount(0);
    await banner.getByRole('button', { name: 'operator' }).click();
    await expect(page.getByRole('menu').getByText('admin', { exact: true })).toBeVisible();
  });

  test('a member opening an admin page sees Not available in the same shell', async ({ page }) => {
    await stubOrca(page, { user: member });
    await page.goto('/topology');
    await expect(page).toHaveURL(/\/topology$/);
    await expect(page.getByRole('heading', { name: 'Not available' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Main', exact: true })).toBeVisible();
  });

  for (const path of [
    '/kiosk',
    '/plugins',
    '/people',
    '/backups',
    '/jobs',
    '/setup',
    '/services/new',
  ])
    test(`a member opening ${path} sees Not available`, async ({ page }) => {
      await stubOrca(page, { user: member });
      await page.goto(path);
      await expect(page.getByRole('heading', { name: 'Not available' })).toBeVisible();
    });

  test('a single look with no media palette', async ({ page }) => {
    await stubOrca(page, { user: member });
    await page.goto('/media');
    await expect(page.getByRole('heading', { name: 'Media' })).toBeVisible();
    await expect(page.locator('html')).not.toHaveAttribute('data-look', /.*/);
  });

  test('a phone member gets Home and Media, with Requests in the menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubOrca(page, { user: member });
    await page.goto('/');
    const tabs = page.getByRole('navigation', { name: 'Tabs' });
    await expect(tabs.getByRole('link')).toHaveText(['Home', 'Media']);
    await tabs.getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('navigation', { name: 'More' }).getByRole('link')).toHaveText([
      'Requests',
    ]);
    await expect(page.getByRole('navigation', { name: 'Main', exact: true })).toBeHidden();
  });

  test('a phone admin reaches the rest through More', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubOrca(page, { user: { ...operator, role: 'super-admin' } });
    await page.goto('/');
    const tabs = page.getByRole('navigation', { name: 'Tabs' });
    await expect(tabs.getByRole('link')).toHaveText(['Home', 'Media', 'Dashboard']);
    await tabs.getByRole('button', { name: 'More' }).click();
    const more = page.getByRole('navigation', { name: 'More' });
    await expect(more.getByRole('link')).toHaveText(['Requests', 'Topology', 'Network', 'Systems']);
    await more.getByRole('link', { name: 'Topology' }).click();
    await expect(page).toHaveURL(/\/topology$/);
    await expect(more).toHaveCount(0);
  });

  test('the phone header stays on one line', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await stubOrca(page, { user: { ...operator, username: 'a-rather-long-username' } });
    await page.goto('/');
    const box = await page.getByRole('banner').boundingBox();
    expect(box?.height).toBeLessThanOrEqual(56);
  });

  test('every icon-only header button has a tooltip', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubOrca(page, { user: operator });
    await page.goto('/');
    for (const [name, tip] of [
      ['Notifications', 'Notifications'],
      ['Privacy', 'Privacy off'],
      ['Theme: System', 'Theme: System'],
    ] as const) {
      await page
        .getByRole('banner')
        .getByRole(name === 'Privacy' ? 'switch' : 'button', {
          name,
          exact: true,
        })
        .hover();
      await expect(page.getByRole('tooltip', { name: tip })).toBeVisible();
    }
  });

  test('privacy mode masks names and addresses on every screen', async ({ page }) => {
    await stubOrca(page, { user: operator });
    await page.goto('/systems');
    await expect(page.getByText('nas-1').first()).toBeVisible();
    await page.getByRole('switch', { name: 'Privacy', exact: true }).click();
    await expect(page.getByRole('status').getByText('Privacy mode on')).toBeVisible();
    await expect(page.getByText(/system-\d/).first()).toBeVisible();
    const text = await page.locator('main').innerText();
    for (const secret of ['nas-1', 'attic', 'node-1', '192.0.2.'])
      expect(text).not.toContain(secret);
    await expect(page.getByRole('banner').getByRole('button', { name: 'user 1' })).toBeVisible();
    await page.goto('/');
    await expect(page.getByRole('status').getByText('Privacy mode on')).toBeVisible();
  });

  test('the sidebar collapses to a rail and remembers it', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await stubOrca(page, { user: operator });
    await page.goto('/');
    const main = page.getByRole('navigation', { name: 'Main', exact: true });
    await expect(main.locator('.side-label').first()).toBeVisible();
    await page.getByRole('button', { name: 'Collapse sidebar' }).click();
    await expect(main.locator('.side-label').first()).toBeHidden();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
    await main.getByRole('link', { name: 'Dashboard' }).hover();
    await expect(page.getByRole('tooltip', { name: 'Dashboard' })).toBeVisible();
    await page.getByRole('button', { name: 'Expand sidebar' }).click();
    await expect(main.locator('.side-label').first()).toBeVisible();
  });

  test('a narrow window shows the rail with tooltips', async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 800 });
    await stubOrca(page, { user: operator });
    await page.goto('/topology');
    const main = page.getByRole('navigation', { name: 'Main', exact: true });
    const current = main.getByRole('link', { name: 'Topology' });
    await expect(current).toHaveAttribute('aria-current', 'page');
    await expect(main.locator('.side-label').first()).toBeHidden();
    await current.focus();
    await expect(page.getByRole('tooltip', { name: 'Topology' })).toBeVisible();
    await expect(page.getByRole('button', { name: /sidebar/ })).toHaveCount(0);
  });

  for (const width of [1000, 1440])
    test(`at ${width}px the header spans the window and the sidebar starts below it`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await stubOrca(page, { user: operator });
      await page.addInitScript(() => {
        localStorage.setItem('orca-privacy', 'on');
      });
      await page.goto('/systems');
      const header = await page.getByRole('banner').boundingBox();
      const sidebar = await page
        .getByRole('navigation', { name: 'Main', exact: true })
        .boundingBox();
      const privacy = await page.getByRole('button', { name: 'Turn off' }).boundingBox();
      expect(header?.x).toBe(0);
      expect(header?.width).toBe(width);
      expect(sidebar?.y).toBeGreaterThanOrEqual((header?.y ?? 0) + (header?.height ?? 0));
      expect(privacy?.y).toBeGreaterThanOrEqual((header?.y ?? 0) + (header?.height ?? 0));
      await page.mouse.wheel(0, 600);
      const scrolled = await page.getByRole('banner').boundingBox();
      expect(scrolled?.y).toBe(0);
    });

  test('rail tooltips open to the right without covering the next item', async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 800 });
    await stubOrca(page, { user: operator });
    await page.goto('/');
    const main = page.getByRole('navigation', { name: 'Main', exact: true });
    const media = main.getByRole('link', { name: 'Media' });
    await media.hover();
    const tip = page.getByRole('tooltip', { name: 'Media' });
    await expect(tip).toBeVisible();
    const link = await media.boundingBox();
    const box = await tip.boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual((link?.x ?? 0) + (link?.width ?? 0));
    await tip.hover();
    await expect(tip).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tip).toBeHidden();
  });

  test('a rail link has no duplicate description', async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 800 });
    await stubOrca(page, { user: operator });
    await page.goto('/');
    const home = page
      .getByRole('navigation', { name: 'Main', exact: true })
      .getByRole('link', { name: 'Home' });
    await expect(home).not.toHaveAttribute('aria-describedby');
  });

  test('the More sheet takes focus, traps Tab and returns focus on Escape', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubOrca(page, { user: operator });
    await page.goto('/');
    const moreButton = page.getByRole('navigation', { name: 'Tabs' }).getByRole('button', {
      name: 'More',
    });
    await moreButton.click();
    const links = page.getByRole('navigation', { name: 'More' }).getByRole('link');
    await expect(links.first()).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(links.last()).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(links.first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(links).toHaveCount(0);
    await expect(moreButton).toBeFocused();
    await moreButton.click();
    await page.goBack().catch(() => undefined);
    await page.goto('/media');
    await expect(page.getByRole('navigation', { name: 'More' })).toHaveCount(0);
  });

  test('the More sheet never covers the header', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubOrca(page, { user: operator });
    await page.goto('/');
    await page.getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('banner')).toBeVisible();
    const box = await page.getByRole('banner').boundingBox();
    const hit = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x ?? 0, y ?? 0)?.closest('header') !== null,
      [(box?.width ?? 0) / 2, (box?.height ?? 0) / 2],
    );
    expect(hit).toBe(true);
  });
});
