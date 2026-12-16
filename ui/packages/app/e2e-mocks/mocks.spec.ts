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
    '/services/new',
    '/plugins',
    '/people',
    '/backups',
    '/jobs',
    '/kiosk',
    '/setup',
  ],
  member: ['/', '/media', '/requests', '/kiosk'],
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
        await page.evaluate(() => { window.scrollTo(0, document.documentElement.scrollHeight); });
        const clear = await page.evaluate(() => {
          const sw = document.querySelector('[data-testid="mock-role"]');
          const main = document.querySelector('main');
          if (!sw || !main) return false;
          const box = sw.getBoundingClientRect();
          const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          return box.top >= main.getBoundingClientRect().bottom && hit !== null && sw.contains(hit);
        });
        expect(clear, `role switch overlaps content on ${path} at ${String(width)}px`).toBe(true);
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

test('service tabs include connections, logs, metrics and settings', async ({ page }) => {
  await asRole(page, 'super-admin');
  await page.goto(`/services/${IDS.tv1}`);
  await page.getByRole('tab', { name: 'Connections' }).click();
  await expect(page.getByText('Broken')).toBeVisible();
  await page.getByRole('tab', { name: 'Logs' }).click();
  await expect(page.getByText('Started, listening').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Metrics' }).click();
  await expect(page.getByText('CPU · last 24 samples')).toBeVisible();
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Edit' }).first().click();
  await page.getByRole('textbox', { name: 'Display name' }).fill('tv-renamed');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('tv-renamed')).toBeVisible();
});

test('topology graph opens the inspector', async ({ page }) => {
  await asRole(page, 'super-admin');
  await page.goto('/topology');
  await page.getByRole('radio', { name: 'Graph' }).click();
  await page.getByRole('button', { name: /^node-1,/ }).click();
  const panel = page.getByRole('complementary', { name: 'node-1 details' });
  await expect(panel).toContainText('Runs on');
  await expect(panel).toContainText('Mounts');
  await panel.getByRole('button', { name: 'More' }).click();
  await page.getByRole('menuitem', { name: 'Restart' }).click();
  await expect(panel.getByRole('status')).toContainText('restarted');
});

test('plugin update approves and installs from discover', async ({ page }) => {
  await asRole(page, 'super-admin');
  await page.goto('/plugins');
  await page.getByRole('button', { name: 'Approve 1.9.0' }).click();
  await expect(page.getByRole('button', { name: 'Approve 1.9.0' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Discover' }).click();
  await page.getByRole('button', { name: 'Install…' }).first().click();
  await page.getByRole('combobox').selectOption({ label: 'node-1' });
  await page.getByRole('button', { name: 'Install', exact: true }).click();
  await expect(page.getByText('Installed on node-1')).toBeVisible();
});

test('invite and group grants', async ({ page }) => {
  await asRole(page, 'super-admin');
  await page.goto('/people');
  await page.getByRole('button', { name: 'Invite' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('guest-3');
  await page.getByRole('textbox', { name: 'Email' }).fill('guest-3@example.internal');
  await page.getByRole('button', { name: 'Send invite' }).click();
  await expect(page.getByRole('status')).toContainText('guest-3');
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('tab', { name: 'Groups' }).click();
  await page.getByRole('button', { name: 'Edit access' }).nth(1).click();
  await page.getByRole('radiogroup', { name: 'Family access to music-1' }).getByRole('radio', { name: 'Use' }).click();
  await expect(page.getByRole('radiogroup', { name: 'Family access to music-1' }).getByRole('radio', { name: 'Use' })).toHaveAttribute('aria-checked', 'true');
});

test('restore wizard starts a job', async ({ page }) => {
  await asRole(page, 'super-admin');
  await page.goto('/backups');
  await page.getByRole('button', { name: 'Restore…' }).first().click();
  await page.getByRole('radio').first().check();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio').first().check();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await page.getByRole('status').getByRole('link', { name: 'Jobs' }).click();
  await expect(page.getByText(/^Restore media-1/)).toBeVisible();
});

test('create a service and open it', async ({ page }) => {
  await asRole(page, 'super-admin');
  await page.goto('/services/new');
  await page.getByRole('button', { name: /File sync/ }).click();
  await page.getByRole('combobox').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Review' }).click();
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByRole('link', { name: 'Open syncthing-1' }).click();
  await expect(page.getByRole('heading', { name: 'syncthing-1' })).toBeVisible();
});

test('first-run setup steps through', async ({ page }) => {
  await asRole(page, 'super-admin');
  await page.goto('/setup');
  await page.getByRole('textbox', { name: /Access code/ }).fill('000000');
  await page.getByRole('textbox', { name: 'Username' }).fill('admin-1');
  await page.getByLabel('Password').fill('a long password');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('alert')).toContainText('not valid');
  await page.getByRole('textbox', { name: /Access code/ }).fill('123456');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('textbox', { name: '6-digit code' }).fill('123456');
  await page.getByRole('button', { name: 'Verify' }).click();
  await page.getByRole('checkbox').first().check();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('status')).toContainText('orca is ready');
});

test('kiosk scenes set the lights', async ({ page }) => {
  await asRole(page, 'member');
  await page.goto('/kiosk');
  await page.getByRole('button', { name: 'All off' }).click();
  await expect(page.getByRole('button', { name: 'All off' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('switch', { name: 'Ceiling on' }).or(page.getByRole('checkbox', { name: 'Ceiling on' }))).not.toBeChecked();
});

test('sign in asks for a two-factor code', async ({ page }) => {
  await asRole(page, 'signed-out');
  await page.goto('/signin');
  await page.getByLabel('Username').fill('member-1');
  await page.getByLabel('Password').fill('a long password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('textbox', { name: 'Code' }).fill('000000');
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByRole('alert')).toContainText('wrong');
  await page.getByRole('textbox', { name: 'Code' }).fill('123456');
  await page.getByRole('button', { name: 'Verify' }).click();
  await page.waitForURL(url => url.pathname === '/');
  await expect(page.getByRole('heading', { name: 'Hi, member-1' })).toBeVisible();
});
