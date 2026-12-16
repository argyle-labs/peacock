import { expect, test } from '@playwright/test';
import { mockOrca, operator } from './journeys/mock';

const reader = { ...operator, role: 'read', username: 'sam' };

test.describe('App shell', () => {
  test('an admin lands on Home with an Admin entry into the admin nav', async ({ page }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/');
    const main = page.getByRole('navigation', { name: 'Main', exact: true });
    await expect(main.getByRole('link')).toHaveText(['Home', 'Browse', 'My services & requests']);
    await page.getByRole('link', { name: 'Admin', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    const admin = page.getByRole('navigation', { name: 'Admin', exact: true });
    await expect(admin.getByRole('link')).toHaveText(['Dashboard', 'Topology', 'Network', 'Media']);
    await expect(page.getByRole('switch', { name: 'Privacy', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Home', exact: true })).toBeVisible();
  });

  test('a standard user is kept out of admin routes', async ({ page }) => {
    await mockOrca(page, { user: reader });
    await page.goto('/topology');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('link', { name: 'Admin', exact: true })).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('data-look', 'media');
  });

  test('a phone gets a bottom tab bar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockOrca(page, { user: operator });
    await page.goto('/dashboard');
    const tabs = page.getByRole('navigation', { name: 'Admin tabs' });
    await expect(tabs).toBeVisible();
    for (const name of ['Dashboard', 'Topology', 'Network', 'Media'])
      await expect(tabs.getByRole('link', { name, exact: true })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Admin', exact: true })).toBeHidden();
    await expect(page.getByRole('link', { name: 'Home', exact: true })).toBeVisible();
  });

  test('on a phone a super-admin reaches Admin from Home', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockOrca(page, { user: { ...operator, role: 'super-admin' } });
    await page.goto('/');
    await page.getByRole('link', { name: 'Admin', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('privacy mode masks names and addresses on every screen', async ({ page }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/systems');
    await expect(page.getByText('nas-1').first()).toBeVisible();
    await page.getByRole('switch', { name: 'Privacy', exact: true }).click();
    await expect(page.getByRole('status').getByText('Privacy mode on')).toBeVisible();
    await expect(page.getByText(/system-\d/).first()).toBeVisible();
    const text = await page.locator('main').innerText();
    for (const secret of ['nas-1', 'media-1', 'node-1', '192.0.2.'])
      expect(text).not.toContain(secret);
    await expect(page.getByRole('banner').getByRole('button', { name: 'user 1' })).toBeVisible();
    await page.goto('/');
    await expect(page.getByRole('status').getByText('Privacy mode on')).toBeVisible();
  });
});
