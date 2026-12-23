import { expect, test } from '@playwright/test';
import { captureStep } from './journeys/capture';
import { mockOrca, operator } from './journeys/mock';

const story = 'network/manage-router';

test.describe('Manage the router', () => {
  test('As an operator, I want one router and firewall screen that is the same for OPNsense, OpenWrt, MikroTik and UniFi, with capability badges, so that I read WAN, VLANs, DHCP, forwards, rules and VPN the same way whatever the provider.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/network/router');

    await test.step('criteria 1 and 3: one layout, reservations link to routes', async () => {
      await expect(page.getByRole('heading', { name: 'Router · opnsense' })).toBeVisible();
      for (const section of [
        'Capabilities',
        'WAN',
        'VLANs',
        'DHCP reservations',
        'Port forwards',
        'Firewall rules',
        'VPN',
      ])
        await expect(page.getByRole('heading', { name: section, exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: 'jellyfin' })).toBeVisible();
    });

    await captureStep(page, story, 'opnsense');

    await test.step('criteria 2 and 4: another provider, same screen, capability badges', async () => {
      await page.getByRole('link', { name: 'openwrt-lab · OpenWrt' }).click();
      await expect(page.getByRole('heading', { name: 'Router · openwrt-lab' })).toBeVisible();
      await expect(page.getByText('OpenWrt expands each alias into its addresses')).toBeVisible();
      await expect(page.getByText('aliases expanded')).toBeVisible();
      await expect(page.getByText('WireGuard only').first()).toBeVisible();
    });

    await captureStep(page, story, 'openwrt');
  });
});
