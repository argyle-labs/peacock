import { expect, test, type Page } from '@playwright/test';
import { stubOrca, now, operator } from './journeys/orca';

const at = (minutesAgo: number) => now.getTime() - minutesAgo * 60_000;
const note = (key: string, title: string, minutesAgo: number, extra: object = {}) => ({
  key,
  title,
  body: `${title} details`,
  source: 'plex',
  severity: 'info',
  actionable: false,
  audience: 'user',
  state: 'active',
  createdAt: at(minutesAgo),
  updatedAt: at(minutesAgo),
  ...extra,
});
const pending = {
  id: '0193a6f0-0000-7000-8000-0000000000a1',
  state: 'pending',
  tool: 'system.reboot',
  detail: 'Approve a reboot',
  dedupKey: 'a1',
  createdAt: at(1),
  updatedAt: at(1),
  steps: {},
};

interface Feed {
  notifications?: unknown[];
  role?: string;
  failList?: boolean;
  completeState?: string;
}

async function withFeed(page: Page, feed: Feed = {}) {
  const calls: { path: string; body: unknown }[] = [];
  let approvals = [pending];
  await stubOrca(
    page,
    { user: { ...operator, role: feed.role ?? 'member' } },
    {
      '/api/v1/notify.list': () =>
        feed.failList
          ? { status: 500, json: { error: 'notify store offline' } }
          : { json: { notifications: feed.notifications ?? [], total: 0 } },
      '/api/v1/notify.update': body => {
        calls.push({ path: 'notify.update', body });
        return { json: { notification: null } };
      },
      '/api/v1/action.list': () => ({ json: { items: approvals } }),
      '/api/v1/action.complete': body => {
        calls.push({ path: 'action.complete', body });
        approvals = [];
        return { json: { item: { ...pending, state: feed.completeState ?? 'completed' } } };
      },
      '/api/v1/action.dismiss': body => {
        calls.push({ path: 'action.dismiss', body });
        approvals = [];
        return { json: { dismissed: true } };
      },
    },
  );
  return calls;
}

const bell = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: /^Notifications/ });
const list = (page: Page) => page.getByRole('dialog', { name: 'Notifications' });
const detail = (page: Page) =>
  page.getByRole('dialog').filter({ has: page.locator('h2#notification-detail-title') });

test.describe('Notifications', () => {
  test('the badge counts unread and caps at 9+', async ({ page }) => {
    await withFeed(page, {
      notifications: Array.from({ length: 12 }, (_, i) => note(`n${i}`, `Note ${i}`, i)),
    });
    await page.goto('/');
    await expect(bell(page)).toHaveAccessibleName('Notifications, 12 unread');
    await expect(bell(page)).toHaveText('9+');
  });

  test('no badge and an empty state when nothing is new', async ({ page }) => {
    await withFeed(page);
    await page.goto('/');
    await expect(bell(page)).toHaveText('');
    await bell(page).click();
    await expect(list(page)).toContainText("You're all caught up");
  });

  test('a failed load shows an error, not all caught up', async ({ page }) => {
    await withFeed(page, { failList: true });
    await page.goto('/');
    await bell(page).click();
    await expect(list(page).getByRole('alert')).toContainText("Couldn't load notifications");
    await expect(list(page)).not.toContainText("You're all caught up");
  });

  test('each item has an announced unread dot and a dismiss button', async ({ page }) => {
    const calls = await withFeed(page, {
      notifications: [note('n1', 'Movie added', 5), note('n2', 'Show finished', 60)],
    });
    await page.goto('/');
    await bell(page).click();
    await expect(list(page).getByRole('img', { name: 'Unread' })).toHaveCount(2);
    const dismiss = list(page).getByRole('button', { name: 'Dismiss Movie added' });
    await dismiss.hover();
    await expect(page.getByRole('tooltip', { name: 'Dismiss', exact: true })).toBeVisible();
    await dismiss.click();
    await expect(list(page).getByRole('listitem')).toHaveCount(1);
    await expect(bell(page)).toHaveText('1');
    expect(calls).toEqual([{ path: 'notify.update', body: { action: 'dismiss', key: 'n1' } }]);
  });

  test('mark all read clears the badge', async ({ page }) => {
    await withFeed(page, {
      notifications: [note('n1', 'Movie added', 5), note('n2', 'Show finished', 60)],
    });
    await page.goto('/');
    await bell(page).click();
    await list(page).getByRole('button', { name: 'Mark all read' }).click();
    await expect(bell(page)).toHaveText('');
    await expect(list(page)).toContainText("You're all caught up");
  });

  test('arrow keys move through the list and Tab stays inside', async ({ page }) => {
    await withFeed(page, { notifications: [note('n1', 'First', 1)] });
    await page.goto('/');
    await bell(page).click();
    const buttons = list(page).getByRole('button');
    await expect(buttons.nth(1)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(buttons.nth(2)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(buttons.nth(0)).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(buttons.nth(2)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(buttons.nth(0)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(list(page)).toHaveCount(0);
    await expect(bell(page)).toBeFocused();
  });

  test('a notification opens its detail with only Dismiss and a related link', async ({ page }) => {
    await withFeed(page, {
      notifications: [note('n1', 'Backup failed', 3, { sourceRef: '/systems' })],
    });
    await page.goto('/');
    await bell(page).click();
    await list(page)
      .getByRole('button', { name: /^Backup failed/ })
      .click();
    const panel = detail(page);
    await expect(panel).toContainText('Backup failed details');
    await expect(panel).toContainText('plex');
    await expect(panel).toContainText('3m ago');
    await expect(panel.getByRole('link', { name: 'Open related page' })).toHaveAttribute(
      'href',
      '/systems',
    );
    await expect(panel.getByRole('button', { name: 'Approve' })).toHaveCount(0);
    await panel.getByRole('button', { name: 'Dismiss' }).click();
    await expect(panel).toHaveCount(0);
    await expect(bell(page)).toHaveText('');
  });

  test('Escape closes the detail and returns focus to the bell', async ({ page }) => {
    await withFeed(page, { notifications: [note('n1', 'Movie added', 5)] });
    await page.goto('/');
    await bell(page).click();
    await page.keyboard.press('Enter');
    await expect(detail(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(detail(page)).toHaveCount(0);
    await expect(bell(page)).toBeFocused();
  });

  test('an admin approves a request from its detail', async ({ page }) => {
    const calls = await withFeed(page, { role: 'admin' });
    await page.goto('/');
    await expect(bell(page)).toHaveText('1');
    await bell(page).click();
    await list(page)
      .getByRole('button', { name: /^Approval needed/ })
      .click();
    await expect(bell(page)).toHaveText('');
    const panel = detail(page);
    await panel.getByRole('button', { name: 'Approve' }).click();
    await expect(panel.getByRole('status')).toHaveText('Approved and done.');
    expect(calls).toEqual([{ path: 'action.complete', body: { id: pending.id } }]);
    await bell(page).click();
    await expect(list(page)).toContainText("You're all caught up");
  });

  test('denying asks for confirmation first', async ({ page }) => {
    const calls = await withFeed(page, { role: 'admin' });
    await page.goto('/');
    await bell(page).click();
    await list(page)
      .getByRole('button', { name: /^Approval needed/ })
      .click();
    const panel = detail(page);
    await panel.getByRole('button', { name: 'Deny', exact: true }).click();
    expect(calls).toEqual([]);
    await expect(panel.getByRole('alert')).toContainText('Deny this request?');
    await panel.getByRole('button', { name: 'Yes, deny' }).click();
    await expect(panel.getByRole('status')).toHaveText('Denied.');
    expect(calls).toEqual([{ path: 'action.dismiss', body: { id: pending.id } }]);
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
  });

  test('a retry that does not finish reports its state', async ({ page }) => {
    await withFeed(page, { role: 'admin', completeState: 'pending' });
    await page.goto('/');
    await bell(page).click();
    await list(page)
      .getByRole('button', { name: /^Approval needed/ })
      .click();
    await detail(page).getByRole('button', { name: 'Approve' }).click();
    await expect(detail(page).getByRole('status')).toHaveText('Approved. Now pending.');
  });

  test('forgets approvals hidden by an older version', async ({ page }) => {
    await withFeed(page, { role: 'admin', notifications: [] });
    await page.addInitScript(() => {
      localStorage.setItem('orca-hidden-approvals', '["a1"]');
    });
    await page.goto('/');
    await bell(page).click();
    await expect(list(page).getByRole('button', { name: /^Approval needed/ })).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('orca-hidden-approvals')))
      .toBeNull();
  });

  test('an approval has no Dismiss; Deny is how it goes away', async ({ page }) => {
    await withFeed(page, { role: 'admin', notifications: [] });
    await page.goto('/');
    await bell(page).click();
    await expect(list(page).getByRole('button', { name: /^Approval needed/ })).toBeVisible();
    await expect(list(page).getByRole('button', { name: /^Dismiss Approval needed/ })).toHaveCount(
      0,
    );
  });

  test('privacy mode disables every change and says why', async ({ page }) => {
    const calls = await withFeed(page, {
      role: 'admin',
      notifications: [note('n1', 'Movie added', 5)],
    });
    await page.addInitScript(() => {
      localStorage.setItem('orca-privacy', 'on');
    });
    await page.goto('/');
    await bell(page).click();
    await expect(list(page).getByRole('button', { name: 'Mark all read' })).toBeDisabled();
    const dismiss = list(page).getByRole('button', { name: /^Dismiss/ });
    await expect(dismiss).toHaveCount(1);
    for (const button of await dismiss.all()) await expect(button).toBeDisabled();
    await list(page)
      .getByRole('button', { name: /^Approval needed/ })
      .click();
    const approve = detail(page).getByRole('button', { name: 'Approve' });
    await expect(approve).toBeDisabled();
    await approve.hover({ force: true });
    await expect(
      page.getByRole('tooltip', { name: 'Turn off privacy mode to make changes' }).first(),
    ).toBeVisible();
    expect(calls).toEqual([]);
  });

  for (const width of [390, 1000, 1440])
    test(`at ${width}px the header stays on top and the bell keeps working`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await withFeed(page, {
        notifications: [note('n1', 'A rather long notification title that must wrap', 1)],
      });
      await page.goto('/');
      const header = page.getByRole('banner');
      const onTop = () =>
        page.evaluate(() => {
          const b = document.querySelector('header.topbar');
          if (!b) return false;
          const r = b.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return hit !== null && b.contains(hit);
        });
      await bell(page).click();
      await expect(list(page)).toBeVisible();
      await expect(header).toBeVisible();
      expect(await onTop()).toBe(true);
      await list(page)
        .getByRole('button', { name: /^A rather long/ })
        .click();
      await expect(detail(page)).toBeVisible();
      await expect(header).toBeVisible();
      expect(await onTop()).toBe(true);
      const box = await header.boundingBox();
      const panelBox = await detail(page).boundingBox();
      expect(panelBox?.y).toBeGreaterThanOrEqual((box?.y ?? 0) + (box?.height ?? 0));
      await expect(detail(page).getByRole('button', { name: 'Dismiss' })).toBeInViewport();
      const dismissBox = await detail(page).getByRole('button', { name: 'Dismiss' }).boundingBox();
      const hit = await page.evaluate(
        ([x, y]) => document.elementFromPoint(x ?? 0, y ?? 0)?.textContent.trim() ?? '',
        [(dismissBox?.x ?? 0) + 5, (dismissBox?.y ?? 0) + 5],
      );
      expect(hit).toBe('Dismiss');
      const { scroll, client } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(scroll).toBeLessThanOrEqual(client);
      await bell(page).click();
      await expect(detail(page)).toHaveCount(0);
      await expect(list(page)).toBeVisible();
      await bell(page).click();
      await expect(list(page)).toHaveCount(0);
    });
});
