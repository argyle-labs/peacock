import { expect, test, type Page } from '@playwright/test';
import { IDS } from '../src/lib/mocks/data';

type Role = 'super-admin' | 'member' | 'signed-out';

const ROUTES: Record<Role, string[]> = {
  'super-admin': [
    '/',
    '/media',
    '/requests',
    '/dashboard',
    '/topology',
    '/network',
    `/systems/${IDS.node1}`,
    `/systems/${IDS.nas1}`,
    `/systems/${IDS.ctMedia}`,
    `/services/${IDS.media1}`,
    `/services/${IDS.tv1}`,
  ],
  member: ['/', '/media', '/requests'],
  'signed-out': ['/signin', '/signup'],
};

const WIDTHS = [390, 1440];

async function asRole(page: Page, role: Role) {
  await page.addInitScript(r => {
    localStorage.setItem('peacock-mock-role', r);
  }, role);
}

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));
  return errors;
}

for (const role of Object.keys(ROUTES) as Role[]) {
  for (const width of WIDTHS) {
    test(`${role} at ${String(width)}px renders every mock route`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await asRole(page, role);
      const errors = watchErrors(page);
      for (const path of ROUTES[role]) {
        await page.goto(path);
        await expect(page).toHaveURL(new RegExp(`${path.replace(/[/]/g, '\\/')}$`));
        await expect(page.getByRole('main')).not.toBeEmpty();
        await page.waitForTimeout(250);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `${path} overflows at ${String(width)}px`).toBeLessThanOrEqual(0);
      }
      expect(errors).toEqual([]);
    });
  }
}

test('system tabs switch and a setting saves', async ({ page }) => {
  await asRole(page, 'super-admin');
  await page.goto(`/systems/${IDS.node1}`);
  for (const tab of ['Guests', 'Routes', 'Storage', 'Plugins', 'Backups', 'History', 'Settings']) {
    await page.getByRole('tab', { name: tab }).click();
    await expect(page.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true');
  }
  await page.getByRole('button', { name: 'Edit' }).first().click();
  await page.getByRole('textbox', { name: 'Display name' }).fill('node-1-renamed');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('node-1-renamed')).toBeVisible();
});

test('mount a share steps through to success', async ({ page }) => {
  await asRole(page, 'super-admin');
  await page.goto(`/services/${IDS.media1}`);
  await page.getByRole('tab', { name: 'Storage' }).click();
  await page.getByRole('button', { name: 'Mount a share' }).click();
  await page.getByRole('button', { name: /downloads on nas-1/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: /The guest/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Mount', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('downloads is mounted');
});

test('approving a request notifies the member', async ({ page }) => {
  await asRole(page, 'super-admin');
  await page.goto('/requests');
  const row = page.getByRole('listitem').filter({ hasText: 'member-1' }).first();
  await row.getByRole('button', { name: 'Approve' }).click();
  await page.getByRole('radio', { name: 'Member' }).or(page.getByRole('button', { name: 'Member' })).first().click();
  await page.waitForURL('**/');
  await expect(page.getByText('Access approved')).toBeVisible();
});
