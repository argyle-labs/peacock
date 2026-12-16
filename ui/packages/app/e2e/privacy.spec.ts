import { expect, test, type Page } from '@playwright/test';
import { fleet, mockOrca, now, operator } from './journeys/mock';

const NAMES = ['node-1', 'nas-1', 'media-1'];
const ADDRESS = /192\.0\.2\.\d|198\.51\.100\.\d/;
const ROUTES = [
  '/',
  '/media',
  '/requests',
  '/dashboard',
  '/topology',
  '/network',
  '/systems',
  ...fleet.members.map(m => `/systems/${m.id}`),
  '/plugins',
  '/people',
  '/backups',
  '/jobs',
];

const note = {
  key: 'n1',
  title: 'Backup failed on nas-1',
  body: 'Offsite copy from media-1 to 198.51.100.7 failed on node-1.',
  source: 'backup',
  severity: 'error',
  actionable: false,
  audience: 'user',
  state: 'active',
  createdAt: now.getTime() - 60_000,
  updatedAt: now.getTime(),
};

function leaks(text: string): string[] {
  const found = NAMES.filter(name => new RegExp(`(?<!\\w)${name}(?!\\w)`, 'i').test(text));
  return ADDRESS.test(text) ? [...found, 'address'] : found;
}

async function privacyOn(page: Page) {
  await mockOrca(
    page,
    { user: { ...operator, role: 'super-admin' } },
    {
      '/api/v1/notify.list': () => ({ json: { notifications: [note], total: 1 } }),
      '/api/v1/action.list': () => ({ json: { items: [] } }),
    },
  );
  await page.addInitScript(() => {
    localStorage.setItem('orca-privacy', 'on');
  });
}

test.describe('Privacy over live design data', () => {
  test('no system name or address shows on any page', async ({ page }) => {
    await privacyOn(page);
    for (const path of ROUTES) {
      await page.goto(path);
      await expect(page.getByRole('main')).not.toBeEmpty();
      await page.waitForTimeout(300);
      expect(leaks(await page.locator('body').innerText()), path).toEqual([]);
    }
  });

  test('the bell and its detail mask names in free text', async ({ page }) => {
    await privacyOn(page);
    await page.goto('/');
    await page
      .getByRole('banner')
      .getByRole('button', { name: /^Notifications/ })
      .click();
    const list = page.getByRole('dialog', { name: 'Notifications' });
    await expect(list.getByRole('listitem')).toHaveCount(1);
    expect(leaks(await list.innerText())).toEqual([]);
    await list.locator('.item').click();
    const detail = page
      .getByRole('dialog')
      .filter({ has: page.locator('#notification-detail-title') });
    await expect(detail).toBeVisible();
    expect(leaks(await detail.innerText())).toEqual([]);
  });

  test('the systems the live provider loads appear by alias', async ({ page }) => {
    await privacyOn(page);
    await page.goto('/topology');
    await expect(page.getByRole('main')).toContainText(/system-\d|host-\d/);
  });
});
