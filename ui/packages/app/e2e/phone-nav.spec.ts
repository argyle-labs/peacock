import { expect, test, type Page } from '@playwright/test';
import { stubOrca, now, operator } from './journeys/orca';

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
  await stubOrca(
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
    const movedWhileOpening = async (click: string, watch: string) => {
      await page.waitForFunction(
        () => !document.documentElement.classList.contains('no-transitions'),
      );
      return page.evaluate(
        ([clickSel, watchSel]) =>
          new Promise<boolean | 'never opened' | 'no click target'>(done => {
            if (!clickSel || !watchSel) throw new Error('selectors are required');
            const target = document.querySelector<HTMLElement>(clickSel);
            if (!target) {
              done('no click target');
              return;
            }
            const before = document.querySelector(watchSel);
            let moved = false;
            let frames = 0;
            const moving = (el: Element) => {
              const style = getComputedStyle(el);
              return (
                el.getAnimations().some(a => a.playState === 'running') ||
                style.transform !== 'none' ||
                Number(style.opacity) < 1
              );
            };
            const sample = (el: Element) => {
              if (moving(el)) moved = true;
              frames += 1;
              if (frames < 12)
                requestAnimationFrame(() => {
                  sample(el);
                });
              else done(moved);
            };
            const watched = (node: Node) => node instanceof Element && node.matches(watchSel);
            const arrived = (records: MutationRecord[]) => {
              const changed = records.find(
                record => record.type === 'attributes' && watched(record.target),
              );
              if (changed) return changed.target as Element;
              const el = document.querySelector(watchSel);
              return el && el !== before ? el : null;
            };
            const timer = setTimeout(() => {
              observer.disconnect();
              done('never opened');
            }, 10_000);
            const observer = new MutationObserver(records => {
              const el = arrived(records);
              if (!el) return;
              observer.disconnect();
              clearTimeout(timer);
              sample(el);
            });
            observer.observe(document.body, {
              childList: true,
              subtree: true,
              attributes: true,
              attributeFilter: ['class', 'open', 'hidden'],
            });
            target.click();
          }),
        [click, watch],
      );
    };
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
