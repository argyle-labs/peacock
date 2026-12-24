import { expect, test } from '@playwright/test';
import { expectRemediations } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator, viewer } from './journeys/mock';

const story = 'storage/see-storage';

test.describe('See storage', () => {
  test('As an operator, I want one storage summary for the fleet and for each system, with what needs attention and how disks, shares, mounts and consumers connect, so that I know where storage stands without opening each host.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/storage');

    await test.step('criterion 1: one health, a headline and tiles that open their screens', async () => {
      await expect(page.getByRole('heading', { name: 'Storage', exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: '5 need attention' })).toHaveAttribute(
        'href',
        '#attention',
      );
      await expect(page.getByRole('link', { name: '14 · 1 warning' })).toHaveAttribute(
        'href',
        '/storage/disks',
      );
    });

    await test.step('criterion 2: every attention item has a remediation that opens a plan', async () => {
      await expect(page.getByText('willow sdf: 8 pending sectors, rising').first()).toBeVisible();
      await expect(page.getByText(/permission denied \(owner root:root\)/)).toBeVisible();
      await expectRemediations(page);
    });

    await test.step('criteria 3 and 4: system rows and the storage chain', async () => {
      await expect(page.getByRole('link', { name: 'maple', exact: true }).last()).toBeVisible();
      await expect(page.getByRole('heading', { name: 'How storage connects' })).toBeVisible();
      await expect(page.getByText('willow array (5 disks + parity)')).toBeVisible();
    });

    await test.step('criterion 6: Storage is an admin item in the nav', async () => {
      await expect(page.locator('aside a[href="/storage"]')).toHaveText('🗄 Storage');
    });

    await captureStep(page, story, 'fleet');

    await test.step('criterion 5: scoping to a system narrows every section', async () => {
      await page
        .getByRole('navigation', { name: 'Scope' })
        .getByRole('link', { name: 'willow' })
        .click();
      await expect(page.getByRole('heading', { name: 'Storage on willow' })).toBeVisible();
      await expect(page.getByRole('link', { name: '3 need attention' })).toBeVisible();
    });

    await captureStep(page, story, 'system');
  });

  test('A signed-in user without the admin role sees no Storage, Network or Services and gets a Needs admin page', async ({
    page,
  }) => {
    await mockOrca(page, { user: viewer });
    await page.goto('/systems');
    await expect(page.locator('aside a[href="/systems"]')).toBeVisible();
    for (const href of ['/storage', '/network', '/services'])
      await expect(page.locator(`aside a[href="${href}"]`)).toHaveCount(0);
    for (const path of ['/storage', '/network', '/services']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: 'Needs admin' })).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Storage' })).toHaveCount(0);
    }
  });
});
