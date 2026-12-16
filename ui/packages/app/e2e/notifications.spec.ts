import { expect, test, type Page } from '@playwright/test';
import { mockOrca, now, operator } from './journeys/mock';

const at = (minutesAgo: number) => now.getTime() - minutesAgo * 60_000;
const note = (key: string, title: string, minutesAgo: number, state = 'active') => ({
  key,
  title,
  body: `${title} details`,
  source: 'plex',
  severity: 'info',
  actionable: false,
  audience: 'user',
  state,
  createdAt: at(minutesAgo),
  updatedAt: at(minutesAgo),
});

async function withFeed(page: Page, notifications: unknown[], role = 'member') {
  const dismissed: string[] = [];
  await mockOrca(
    page,
    { user: { ...operator, role } },
    {
      '/api/v1/notify.list': () => ({ json: { notifications, total: notifications.length } }),
      '/api/v1/notify.update': body => {
        dismissed.push((body as { key: string }).key);
        return { json: { notification: null } };
      },
      '/api/v1/action.list': () => ({
        json: {
          items: [
            {
              id: 'a1',
              state: 'pending',
              tool: 'system.reboot',
              detail: 'Approve a reboot',
              dedupKey: 'a1',
              createdAt: at(1),
              updatedAt: at(1),
              steps: {},
            },
          ],
        },
      }),
    },
  );
  return dismissed;
}

const bell = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: /^Notifications/ });

test.describe('Notifications', () => {
  test('the badge counts unread and caps at 9+', async ({ page }) => {
    await withFeed(
      page,
      Array.from({ length: 12 }, (_, i) => note(`n${i}`, `Note ${i}`, i)),
    );
    await page.goto('/');
    await expect(bell(page)).toHaveAccessibleName('Notifications, 12 unread');
    await expect(bell(page)).toHaveText('9+');
  });

  test('no badge and an empty state when nothing is new', async ({ page }) => {
    await withFeed(page, []);
    await page.goto('/');
    await expect(bell(page)).toHaveText('');
    await bell(page).click();
    await expect(page.getByRole('dialog', { name: 'Notifications' })).toContainText(
      "You're all caught up",
    );
  });

  test('opens, marks all read, and closes with Escape back to the bell', async ({ page }) => {
    const dismissed = await withFeed(page, [
      note('n1', 'Movie added', 5),
      note('n2', 'Show finished', 60),
      note('n3', 'Old news', 600, 'dismissed'),
    ]);
    await page.goto('/');
    await bell(page).click();
    const dialog = page.getByRole('dialog', { name: 'Notifications' });
    await expect(dialog.getByRole('listitem')).toHaveCount(3);
    await expect(dialog.getByRole('listitem').first()).toContainText('Movie added');
    await expect(dialog.getByRole('listitem').first()).toContainText('5m ago');
    await expect(dialog.getByLabel('Unread')).toHaveCount(2);
    await dialog.getByRole('button', { name: 'Mark all read' }).click();
    await expect(dialog.getByLabel('Unread')).toHaveCount(0);
    expect(dismissed.sort()).toEqual(['n1', 'n2']);
    await expect(bell(page)).toHaveText('');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(bell(page)).toBeFocused();
  });

  test('arrow keys move through the list and Tab stays inside', async ({ page }) => {
    await withFeed(page, [note('n1', 'First', 1), note('n2', 'Second', 2)]);
    await page.goto('/');
    await bell(page).click();
    const dialog = page.getByRole('dialog', { name: 'Notifications' });
    const buttons = dialog.getByRole('button');
    await expect(buttons.nth(0)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(buttons.nth(1)).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await expect(buttons.nth(2)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(buttons.nth(0)).toBeFocused();
  });

  test('admins also see approvals waiting on them', async ({ page }) => {
    await withFeed(page, [], 'admin');
    await page.goto('/');
    await expect(bell(page)).toHaveText('1');
    await bell(page).click();
    await expect(page.getByRole('dialog', { name: 'Notifications' })).toContainText(
      'Approval needed: system.reboot',
    );
  });

  test('the panel fits a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await withFeed(page, [note('n1', 'A rather long notification title that must wrap', 1)]);
    await page.goto('/');
    await bell(page).click();
    await expect(page.getByRole('dialog', { name: 'Notifications' })).toBeVisible();
    const { scroll, client } = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(scroll).toBeLessThanOrEqual(client);
  });
});
