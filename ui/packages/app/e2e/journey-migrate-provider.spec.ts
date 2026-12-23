import { expect, test } from '@playwright/test';
import { captureStep } from './journeys/capture';
import { mockOrca, operator } from './journeys/mock';

const story = 'network/migrate-provider';

test.describe('Migrate a network provider', () => {
  test('As an operator, I want to move routes, reservations, forwards, rules, VLANs, rewrites and blocklists between providers of the same kind, seeing a per-item diff and capability report, staging and cutting over, with rollback, so that I can change routers or DNS without rebuilding by hand.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/network/migrate');

    await test.step('criterion 1: choose what to move', async () => {
      await expect(page.getByRole('heading', { name: 'Choose what to move' })).toBeVisible();
      await expect(page.getByRole('radio', { name: 'Router and firewall' })).toBeChecked();
    });

    await captureStep(page, story, 'choose');

    await test.step('criterion 2: per-item diff and capability report', async () => {
      await page.getByRole('button', { name: 'Export and compare' }).click();
      await expect(page.getByRole('heading', { name: 'OPNsense → OpenWrt' })).toBeVisible();
      await expect(page.getByText('OpenWrt expands the alias into its 3 addresses')).toBeVisible();
      await expect(page.getByText('1 stay on the source')).toBeVisible();
    });

    await captureStep(page, story, 'review');

    await test.step('criterion 3: stage with the target serving no clients', async () => {
      await page.getByRole('button', { name: 'Stage on openwrt-lab' }).click();
      await expect(
        page.getByText('Staged on openwrt-lab: both active, opnsense serves every client'),
      ).toBeVisible();
    });

    await captureStep(page, story, 'staged');

    await test.step('criterion 4: cut over previews a plan', async () => {
      await page.getByRole('button', { name: 'Cut over to openwrt-lab' }).click();
      await expect(
        page.getByRole('dialog').getByText('DHCP points clients at openwrt-lab'),
      ).toBeVisible();
    });

    await captureStep(page, story, 'cutover-plan');

    await test.step('criterion 4: the target takes over and the source stays ready', async () => {
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(
        page.getByText('openwrt-lab is active · opnsense is ready for rollback'),
      ).toBeVisible();
    });

    await captureStep(page, story, 'cut-over');

    await test.step('criterion 5: roll back restores the source', async () => {
      await page.getByRole('button', { name: 'Roll back to opnsense' }).click();
      await expect(
        page.getByText('Rolled back: opnsense is active again; openwrt-lab keeps the staged copy'),
      ).toBeVisible();
    });

    await captureStep(page, story, 'rolled-back');
  });
});
