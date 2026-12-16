import { test, expect } from '@playwright/test';
import { mockOrca, operator } from './journeys/mock';

test.describe('Theme mode', () => {
  test('follows the system setting with no saved choice', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.dataset['mode'])).toBe('dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
  });

  test('a saved choice overrides the system setting', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem('orca-mode', 'light');
    });
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
  });

  test('semantic color tokens are defined', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--kind-lxc'),
    );
    const tokens = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return [
        '--color-danger',
        '--color-warning',
        '--color-success',
        '--color-info',
        '--kind-lxc',
      ].map(name => style.getPropertyValue(name).trim());
    });
    for (const value of tokens) expect(value).not.toBe('');
  });

  test('signed-in users get one look that follows the chosen mode', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await mockOrca(page, { user: { ...operator, role: 'member' } });
    await page.goto('/');
    await expect(page.getByRole('navigation', { name: 'Main', exact: true })).toBeVisible();
    await expect(page.locator('html')).not.toHaveAttribute('data-look', /.*/);
    const bg = () =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim(),
      );
    expect(await bg()).toBe('#0b1026');
    await page.getByRole('button', { name: 'Theme: System' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
    expect(await bg()).toBe('#f8faff');
    await expect(page.getByRole('button', { name: 'Theme: Light' })).toBeVisible();
  });

  test('one icon button cycles system, light, dark and announces each', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    const toggle = page.getByRole('button', { name: /^Theme: / });
    await expect(toggle).toHaveAccessibleName('Theme: System');
    await expect(toggle).not.toHaveAttribute('title');
    await toggle.hover();
    await expect(page.getByRole('tooltip', { name: 'Theme: System' })).toBeVisible();
    await expect(toggle).toHaveAccessibleDescription('Theme: System');
    await expect(toggle).toHaveText('');
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAccessibleName('Theme: Light');
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
    await expect(page.getByRole('status').filter({ hasText: 'Theme: Light' })).toBeAttached();
    await expect(page.getByRole('tooltip', { name: 'Theme: Light' })).toBeVisible();
    await page.keyboard.press('Space');
    await expect(toggle).toHaveAccessibleName('Theme: Dark');
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAccessibleName('Theme: System');
    expect(await page.evaluate(() => localStorage.getItem('orca-mode'))).toBeNull();
  });

  test('the icon animates, and swaps instantly under reduced motion', async ({ page }) => {
    const duration = () =>
      page.evaluate(() => {
        const rays = document.querySelector('button[aria-label^="Theme"] .rays');
        return rays ? getComputedStyle(rays).transitionDuration : '';
      });
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Theme: System' })).toBeVisible();
    expect(await duration()).toMatch(/^0\.3s/);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await duration()).toMatch(/^0s/);
  });

  test('the same toggle is on phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Theme: System' })).toBeVisible();
  });
});
