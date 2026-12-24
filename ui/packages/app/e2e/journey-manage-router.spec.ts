import { expect, test } from '@playwright/test';
import { expectRemediations } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator } from './journeys/mock';

const story = 'network/manage-router';

test.describe('Manage the router', () => {
  test('As an operator, I want one router and firewall screen that is the same for OPNsense, OpenWrt, MikroTik and UniFi, with capability badges, so that I read WAN, VLANs, DHCP, forwards, rules and VPN the same way whatever the provider.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/network/router');

    await test.step('criteria 1 and 2: every section with capabilities and the down tunnel remediated', async () => {
      await expect(page.getByRole('heading', { name: 'Router · opnsense' })).toBeVisible();
      for (const section of [
        'Capabilities',
        'WAN',
        'VLANs',
        'DHCP reservations',
        'Port forwards',
        'Firewall rules',
        'Aliases',
        'VPN',
      ])
        await expect(page.getByRole('heading', { name: section, exact: true })).toBeVisible();
      await expect(page.getByText('ovpn1 site link is down')).toBeVisible();
      await expectRemediations(page);
    });

    await captureStep(page, story, 'opnsense');

    await test.step('criterion 3: every object is created, edited and deleted through a plan', async () => {
      await page.getByRole('button', { name: 'Add a reservation' }).click();
      const form = page.getByRole('form', { name: 'Add a reservation' });
      await form.getByRole('textbox', { name: 'Name' }).fill('audiobookshelf');
      await form.getByRole('textbox', { name: 'MAC' }).fill('bc:24:11:00:00:50');
      await form.getByRole('textbox', { name: 'Address' }).fill('192.0.2.50');
      await form.getByRole('button', { name: 'Preview' }).click();
      const dialog = page.getByRole('dialog');
      await expect(
        dialog.getByRole('heading', { name: 'Add reservation audiobookshelf' }),
      ).toBeVisible();
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(
        page.getByRole('button', { name: 'Edit reservation audiobookshelf' }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Delete reservation audiobookshelf' }),
      ).toBeVisible();
    });

    await test.step('criterion 4: the down tunnel restarts from its remediation', async () => {
      await page
        .getByRole('list', { name: 'Needs attention' })
        .getByRole('button', { name: 'Restart ovpn1' })
        .click();
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(page.getByText('ovpn1 site link is down')).toHaveCount(0);
    });

    await test.step('criterion 5: the same screen for OpenWrt with its capability gaps', async () => {
      await page
        .getByRole('navigation', { name: 'Router' })
        .getByRole('link', { name: /openwrt-lab/ })
        .click();
      await expect(page.getByRole('heading', { name: 'Router · openwrt-lab' })).toBeVisible();
      await expect(
        page.getByText(
          'OpenWrt has no aliases; orca expands each alias into its addresses in the rules',
        ),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Add an alias' })).toBeDisabled();
      await expect(page.getByText('WireGuard only')).toBeVisible();
    });

    await captureStep(page, story, 'openwrt');
  });
});
