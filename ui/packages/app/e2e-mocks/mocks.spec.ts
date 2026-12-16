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
        await page.evaluate(() => {
          window.scrollTo(0, document.documentElement.scrollHeight);
        });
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
  await expect(page.getByRole('main').getByRole('status')).toContainText('downloads is mounted');
});

test('approving a request notifies the member', async ({ page }) => {
  await asRole(page, 'super-admin');
  await page.goto('/requests');
  const row = page.getByRole('listitem').filter({ hasText: 'member-1' }).first();
  await row.getByRole('button', { name: 'Approve' }).click();
  await page
    .getByRole('radio', { name: 'Member' })
    .or(page.getByRole('button', { name: 'Member' }))
    .first()
    .click();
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
  await expect(page.getByRole('main').getByRole('status')).toContainText('guest-3');
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('tab', { name: 'Groups' }).click();
  await page.getByRole('button', { name: 'Edit access' }).nth(1).click();
  await page
    .getByRole('radiogroup', { name: 'Family access to music-1' })
    .getByRole('radio', { name: 'Use' })
    .click();
  await expect(
    page
      .getByRole('radiogroup', { name: 'Family access to music-1' })
      .getByRole('radio', { name: 'Use' }),
  ).toHaveAttribute('aria-checked', 'true');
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
  await page.getByRole('main').getByRole('status').getByRole('link', { name: 'Jobs' }).click();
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
  await expect(page.getByRole('main').getByRole('status')).toContainText('orca is ready');
});

test('kiosk scenes set the lights', async ({ page }) => {
  await asRole(page, 'member');
  await page.goto('/kiosk');
  await page.getByRole('button', { name: 'All off' }).click();
  await expect(page.getByRole('button', { name: 'All off' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(
    page
      .getByRole('switch', { name: 'Ceiling on' })
      .or(page.getByRole('checkbox', { name: 'Ceiling on' })),
  ).not.toBeChecked();
});

test('sign in goes straight in, with no two-factor step orca does not have', async ({ page }) => {
  await asRole(page, 'signed-out');
  await page.goto('/signin');
  await page.getByLabel('Username').fill('member-1');
  await page.getByLabel('Password').fill('a long password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(url => url.pathname === '/');
  await expect(page.getByRole('heading', { name: 'Hi, member-1' })).toBeVisible();
});

const SEED_NAMES = [
  'gateway-1',
  'switch-1',
  'node-1',
  'node-2',
  'nas-1',
  'ct-media',
  'ct-arr',
  'vm-home',
  'ct-tools',
  'workstation-1',
  'laptop-1',
  'media-1',
  'music-1',
  'photos-1',
  'tv-1',
  'movies-1',
  'downloads-1',
  'books-1',
  'home-1',
  'git-1',
  'backup-1',
  'dns-1',
  'admin-1',
  'member-1',
  'member-2',
  'member-3',
  'guest-1',
  'guest-2',
];
const ADDRESS = /192\.0\.2\.\d|198\.51\.100\.\d/;

async function privacyOn(page: Page, role: Role = 'super-admin') {
  await asRole(page, role);
  await page.addInitScript(() => {
    localStorage.setItem('orca-privacy', 'on');
  });
}

function leaks(text: string): string[] {
  const found = SEED_NAMES.filter(name => new RegExp(`(?<![\\w])${name}(?![\\w])`, 'i').test(text));
  return ADDRESS.test(text) ? [...found, 'address'] : found;
}

test('privacy mode hides every seed name and address on every route', async ({ page }) => {
  await privacyOn(page);
  for (const path of ROUTES['super-admin']) {
    await page.goto(path);
    await expect(page.getByRole('main')).not.toBeEmpty();
    await page.waitForTimeout(300);
    expect(leaks(await page.locator('body').innerText()), path).toEqual([]);
  }
});

test('privacy mode hides names in the bell, the detail panel and search', async ({ page }) => {
  await privacyOn(page);
  await page.goto('/');
  await page
    .getByRole('banner')
    .getByRole('button', { name: /^Notifications/ })
    .click();
  const list = page.getByRole('dialog', { name: 'Notifications' });
  await expect(list.getByRole('listitem').first()).toBeVisible();
  expect(leaks(await list.innerText())).toEqual([]);
  await list.getByRole('listitem').first().getByRole('button').first().click();
  const detail = page
    .getByRole('dialog')
    .filter({ has: page.locator('#notification-detail-title') });
  await expect(detail).toBeVisible();
  expect(leaks(await detail.innerText())).toEqual([]);
  await page.keyboard.press('Escape');
  await page.getByRole('searchbox', { name: 'Search' }).fill('1');
  expect(leaks(await page.getByRole('main').innerText())).toEqual([]);
  await page.keyboard.press('ControlOrMeta+k');
  expect(leaks(await page.getByRole('dialog', { name: 'Command palette' }).innerText())).toEqual(
    [],
  );
});

test('Home shows the same counts with privacy on as off', async ({ page }) => {
  await asRole(page, 'member');
  await page.goto('/');
  await expect(page.getByRole('main')).not.toBeEmpty();
  await page.waitForTimeout(300);
  const items = page.getByRole('main').getByRole('listitem');
  const plain = await items.count();
  expect(plain).toBeGreaterThan(0);
  await page.evaluate(() => {
    localStorage.setItem('orca-privacy', 'on');
  });
  await page.reload();
  await expect(page.getByRole('main')).not.toBeEmpty();
  await page.waitForTimeout(300);
  await expect(items).toHaveCount(plain);
  await expect(page.getByRole('heading', { name: 'Your services' })).toBeVisible();
});

test('an admin approves and denies requests from the bell', async ({ page }) => {
  await asRole(page, 'super-admin');
  await page.goto('/');
  const bell = page.getByRole('banner').getByRole('button', { name: /^Notifications/ });
  await bell.click();
  const list = page.getByRole('dialog', { name: 'Notifications' });
  await list
    .getByRole('button', { name: /^Approval needed: access\.request/ })
    .first()
    .click();
  const detail = page
    .getByRole('dialog')
    .filter({ has: page.locator('#notification-detail-title') });
  await expect(detail).toContainText('member-1 wants photos-1');
  await detail.getByRole('button', { name: 'Approve' }).click();
  await expect(detail.getByRole('status')).toHaveText('Approved and done.');
  await page.keyboard.press('Escape');
  await bell.click();
  await list
    .getByRole('button', { name: /^Approval needed: media\.request/ })
    .first()
    .click();
  await detail.getByRole('button', { name: 'Deny', exact: true }).click();
  await detail.getByRole('button', { name: 'Yes, deny' }).click();
  await expect(detail.getByRole('status')).toHaveText('Denied.');
  await page.keyboard.press('Escape');
  await page
    .getByRole('navigation', { name: 'Main', exact: true })
    .getByRole('link', { name: 'Requests' })
    .click();
  await expect(page.getByRole('main')).toContainText('Waiting for approval 1');
});

test('the detail panel follows the board and leaves missing rows empty', async ({ page }) => {
  await asRole(page, 'super-admin');
  await page.goto('/');
  await page
    .getByRole('banner')
    .getByRole('button', { name: /^Notifications/ })
    .click();
  await page
    .getByRole('dialog', { name: 'Notifications' })
    .getByRole('button', { name: /^Backup failed/ })
    .click();
  const detail = page
    .getByRole('dialog')
    .filter({ has: page.locator('#notification-detail-title') });
  for (const row of ['System', 'Share', 'Error', 'Affects', 'Fix available', 'Related'])
    await expect(detail.getByText(row, { exact: true })).toBeVisible();
  await expect(detail.getByText('Failed', { exact: true })).toBeVisible();
  for (const name of ['Snooze 1 day', 'Review plan', 'Apply fix'])
    await expect(detail.getByRole('button', { name })).toBeDisabled();
  await expect(detail.getByRole('link', { name: 'Open related page' })).toBeVisible();
});

test('Home search ignores case for systems and services', async ({ page }) => {
  await asRole(page, 'super-admin');
  await page.goto('/');
  await page.getByRole('searchbox', { name: 'Search' }).fill('NODE-1');
  await expect(
    page.getByRole('main').getByRole('link', { name: 'node-1', exact: true }),
  ).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search' }).fill('MEDIA-1');
  await expect(
    page.getByRole('main').getByRole('link', { name: 'media-1', exact: true }),
  ).toBeVisible();
});

test('the search hint matches the boards', async ({ page }) => {
  await asRole(page, 'super-admin');
  await page.goto('/');
  await expect(
    page.getByRole('banner').getByRole('button', { name: 'Search', exact: true }),
  ).toContainText('/ or Ctrl K');
});
