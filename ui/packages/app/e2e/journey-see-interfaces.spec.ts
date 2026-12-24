import { expect, test } from '@playwright/test';
import { expectRemediations } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator } from './journeys/mock';

const story = 'network/see-interfaces';

test.describe('See interfaces', () => {
  test("As an operator, I want each system's links, bridges, VLANs and tunnels with state, speed, MTU, addresses and the routes they carry, and to change them with automatic rollback, so that I can fix a host's network without losing it.", async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/network/interfaces');

    await test.step('criterion 1: every interface with state, addresses and carried routes', async () => {
      await expect(page.getByRole('heading', { name: 'Interfaces on frigg' })).toBeVisible();
      await expect(page.getByText('vmbr0', { exact: true }).first()).toBeVisible();
      await expect(page.getByText('tailscale0', { exact: true })).toBeVisible();
      await expect(page.getByText('no carrier', { exact: true })).toBeVisible();
      await expect(page.getByText('Carries LAN IPv4, LAN IPv6')).toBeVisible();
      await expect(page.getByText('enp2s0 on frigg has no carrier')).toBeVisible();
      await expectRemediations(page);
    });

    await captureStep(page, story, 'interfaces');

    await test.step('criterion 2: the server bounds the MTU, next to the field', async () => {
      await page.getByRole('button', { name: 'Edit vmbr0 on frigg' }).click();
      const form = page.getByRole('form', { name: 'Edit vmbr0 on frigg' });
      await expect(form.getByText('From 1280 to 9216')).toBeVisible();
      await form.getByRole('spinbutton', { name: 'MTU' }).fill('100');
      await form.getByRole('button', { name: 'Preview' }).click();
      await expect(form.getByRole('alert')).toHaveText(
        'The MTU is a whole number from 1280 to 9216.',
      );
      await form.getByRole('spinbutton', { name: 'MTU' }).fill('9000');
      await form.getByRole('button', { name: 'Preview' }).click();
      const dialog = page.getByRole('dialog');
      await expect(
        dialog.getByRole('heading', { name: 'Set MTU 9000 on vmbr0 on frigg' }),
      ).toBeVisible();
      await expect(
        dialog.getByText('Rollback: reverts in 120 s unless frigg answers on the mesh.'),
      ).toBeVisible();
    });

    await captureStep(page, story, 'mtu-plan');

    await test.step('criterion 3: the gateway bridge is refused by the server', async () => {
      await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
      await page
        .getByRole('navigation', { name: 'System' })
        .getByRole('link', { name: 'loki' })
        .click();
      await expect(page.getByRole('heading', { name: 'Interfaces on loki' })).toBeVisible();
      await page.getByRole('button', { name: 'Edit vmbr0 on loki' }).click();
      const form = page.getByRole('form', { name: 'Edit vmbr0 on loki' });
      await form.getByRole('spinbutton', { name: 'MTU' }).fill('9000');
      await form.getByRole('button', { name: 'Preview' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText('Refused')).toBeVisible();
      await expect(
        dialog.getByText(
          'loki runs the gateway (opnsense); its bridge changes from the console on loki',
        ),
      ).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'Confirm' })).toHaveCount(0);
      await expect(dialog.getByRole('button', { name: 'Close', exact: true }).last()).toBeVisible();
    });

    await captureStep(page, story, 'gateway-refused');
  });
});
