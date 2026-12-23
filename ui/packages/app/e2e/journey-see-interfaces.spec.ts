import { expect, test } from '@playwright/test';
import { captureStep } from './journeys/capture';
import { mockOrca, operator } from './journeys/mock';

const story = 'network/see-interfaces';

test.describe('See interfaces', () => {
  test("As an operator, I want each system's links, bridges, VLANs and tunnels with state, speed, MTU, addresses and the routes they carry, and to change them with automatic rollback, so that I can fix a host's network without losing it.", async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/network/interfaces');

    await test.step('criterion 1: interfaces with state, MTU, addresses and carried routes', async () => {
      await expect(page.getByRole('heading', { name: 'Interfaces on frigg' })).toBeVisible();
      await expect(page.getByText('Carries LAN IPv4, LAN IPv6')).toBeVisible();
      await expect(page.getByText('no carrier')).toBeVisible();
    });

    await captureStep(page, story, 'interfaces');

    await test.step('criterion 2: a change previews with automatic rollback', async () => {
      await page.getByRole('button', { name: 'Change MTU on vmbr0', exact: true }).click();
      await page.getByRole('spinbutton', { name: 'MTU for vmbr0' }).fill('9000');
      await page.getByRole('button', { name: 'Preview' }).click();
      const dialog = page.getByRole('dialog');
      await expect(
        dialog.getByText('Rollback: Reverts in 120 s unless frigg answers on the mesh'),
      ).toBeVisible();
    });

    await captureStep(page, story, 'mtu-plan');

    await test.step("criterion 3: the gateway's bridge is refused from a remote session", async () => {
      await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
      await page
        .getByRole('navigation', { name: 'System' })
        .getByRole('link', { name: 'loki' })
        .click();
      await expect(
        page.getByText('4 up · 1 without carrier · loki runs the gateway'),
      ).toBeVisible();
      await page.getByRole('button', { name: 'Change MTU on vmbr0', exact: true }).click();
      await page.getByRole('spinbutton', { name: 'MTU for vmbr0' }).fill('9000');
      await page.getByRole('button', { name: 'Preview' }).click();
      const dialog = page.getByRole('dialog');
      await expect(
        dialog.getByText(
          'loki runs the gateway (opnsense); its bridge changes from the console on loki',
        ),
      ).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'Confirm' })).toHaveCount(0);
    });

    await captureStep(page, story, 'gateway-refused');
  });
});
