import { test, expect } from '@playwright/test';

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
});
