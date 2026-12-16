import { expect, test, type Page } from '@playwright/test';
import { mockOrca, now, operator } from './journeys/mock';

const note = {
  key: 'n1',
  title: 'Movie added',
  body: 'Spring was added',
  source: 'plex',
  severity: 'info',
  actionable: false,
  audience: 'user',
  state: 'active',
  createdAt: now.getTime() - 60_000,
  updatedAt: now.getTime(),
};

async function phone(page: Page, role = 'admin') {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockOrca(
    page,
    { user: { ...operator, role } },
    {
      '/api/v1/notify.list': () => ({ json: { notifications: [note], total: 1 } }),
      '/api/v1/action.list': () => ({ json: { items: [] } }),
    },
  );
  await page.goto('/');
}

const dock = (page: Page) => page.locator('.dock');
const bell = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: /^Notifications/ });
const bottomOf = async (page: Page, name: string) => {
  const box = await page.getByRole('dialog', { name }).boundingBox();
  return (box?.y ?? 0) + (box?.height ?? 0);
};

async function headerOnTop(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const header = document.querySelector('header.topbar');
    if (!header) return false;
    const r = header.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return hit !== null && header.contains(hit);
  });
}

test.describe('Phone navigation', () => {
  test('search is a bar above the tabs and its results rise from it', async ({ page }) => {
    await phone(page);
    const field = dock(page).getByRole('combobox', { name: 'Search' });
    const tabs = await page.getByRole('navigation', { name: 'Tabs' }).boundingBox();
    const box = await field.boundingBox();
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(tabs?.y ?? 0);
    await field.click();
    const list = dock(page).locator('.results');
    await expect(list).toBeVisible();
    const r = await list.boundingBox();
    const header = await page.getByRole('banner').boundingBox();
    expect(r?.y).toBeGreaterThanOrEqual((header?.y ?? 0) + (header?.height ?? 0));
    expect((r?.y ?? 0) + (r?.height ?? 0)).toBeLessThanOrEqual((box?.y ?? 0) + 1);
    expect(await headerOnTop(page)).toBe(true);
    await page
      .getByRole('navigation', { name: 'Tabs' })
      .getByRole('link', { name: 'Media' })
      .click();
    await expect(page).toHaveURL(/\/media$/);
  });

  test('notifications and their detail float up above the dock', async ({ page }) => {
    await phone(page);
    const dockTop = (await dock(page).boundingBox())?.y ?? 0;
    await bell(page).click();
    await expect(page.getByRole('dialog', { name: 'Notifications' })).toBeVisible();
    expect(await bottomOf(page, 'Notifications')).toBeLessThanOrEqual(dockTop);
    expect(await headerOnTop(page)).toBe(true);
    await page
      .getByRole('dialog', { name: 'Notifications' })
      .getByRole('button', { name: /^Movie added/ })
      .click();
    const detail = page.getByRole('dialog', { name: 'Movie added' });
    await expect(detail).toBeVisible();
    const box = await detail.boundingBox();
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(dockTop + 1);
    expect(await headerOnTop(page)).toBe(true);
  });

  test('primary tabs stay few and Requests lives in the menu', async ({ page }) => {
    await phone(page);
    const tabs = page.getByRole('navigation', { name: 'Tabs' });
    await expect(tabs.getByRole('link')).toHaveText(['Home', 'Media', 'Dashboard']);
    await tabs.getByRole('button', { name: 'More' }).click();
    await expect(
      page.getByRole('navigation', { name: 'More' }).getByRole('link', { name: 'Requests' }),
    ).toBeVisible();
  });

  test('another bottom button closes the menu and switches view', async ({ page }) => {
    await phone(page);
    const tabs = page.getByRole('navigation', { name: 'Tabs' });
    await tabs.getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('navigation', { name: 'More' })).toBeVisible();
    await tabs.getByRole('link', { name: 'Media' }).click();
    await expect(page).toHaveURL(/\/media$/);
    await expect(page.getByRole('navigation', { name: 'More' })).toHaveCount(0);
  });

  test('another bottom button closes notifications and switches view', async ({ page }) => {
    await phone(page);
    await bell(page).click();
    await expect(page.getByRole('dialog', { name: 'Notifications' })).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Tabs' })
      .getByRole('link', { name: 'Dashboard' })
      .click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('dialog', { name: 'Notifications' })).toHaveCount(0);
  });

  test('tapping the current tab still closes an open sheet', async ({ page }) => {
    await phone(page);
    await bell(page).click();
    await page
      .getByRole('navigation', { name: 'Tabs' })
      .getByRole('link', { name: 'Home' })
      .click();
    await expect(page.getByRole('dialog', { name: 'Notifications' })).toHaveCount(0);
  });

  test('sheets and pages animate, and stop animating under reduced motion', async ({ page }) => {
    await phone(page);
    const movedWhileOpening = (click: string, watch: string) =>
      page.evaluate(
        ([clickSel, watchSel]) =>
          new Promise<boolean>(done => {
            document.querySelector<HTMLElement>(clickSel ?? '')?.click();
            let frames = 0;
            let moved = false;
            const sample = () => {
              const el = document.querySelector(watchSel ?? '');
              if (el) {
                const style = getComputedStyle(el);
                if (style.transform !== 'none' || Number(style.opacity) < 1) moved = true;
              }
              frames += 1;
              if (frames < 12) requestAnimationFrame(sample);
              else done(moved);
            };
            requestAnimationFrame(sample);
          }),
        [click, watch],
      );
    const idle = () =>
      page.waitForFunction(() => document.getAnimations().every(a => a.playState === 'finished'));
    expect(await movedWhileOpening('.tabbar button', '.more-sheet')).toBe(false);
    await page.keyboard.press('Escape');
    await idle();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Tabs' })).toBeVisible();
    await idle();
    await page.waitForTimeout(300);
    expect(await movedWhileOpening('.tabbar button', '.more-sheet')).toBe(true);
    await page.keyboard.press('Escape');
    await idle();
    expect(await movedWhileOpening('.tabbar a[href="/media"]', '.page-in')).toBe(true);
    await idle();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await movedWhileOpening('.tabbar a[href="/"]', '.page-in')).toBe(false);
  });

  test('nothing overflows sideways with a sheet open', async ({ page }) => {
    await phone(page);
    await bell(page).click();
    const { scroll, client } = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(scroll).toBeLessThanOrEqual(client);
  });
});
