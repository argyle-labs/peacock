import { expect, test } from '@playwright/test';
import { expectRemediations } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator } from './journeys/mock';

const story = 'network/migrate-provider';

test.describe('Migrate a provider', () => {
  test('As an operator, I want to move routes, reservations, forwards, rules, VLANs, rewrites and blocklists between providers of the same kind, seeing a per-item diff and capability report, staging and cutting over, with rollback, so that I can change routers or DNS without rebuilding by hand.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/network/migrate');

    await test.step('criterion 1: choose what to move and where', async () => {
      await expect(page.getByRole('heading', { name: 'Migrate a provider' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Export and compare' })).toBeDisabled();
      await page.getByRole('radio', { name: /Router and firewall/ }).check();
      await page
        .getByRole('combobox', { name: 'Destination' })
        .selectOption({ label: 'OpenWrt (openwrt-lab)' });
    });

    await captureStep(page, story, 'choose');

    await test.step('criterion 2: a per-item review, with each item that stays on the source remediated', async () => {
      await page.getByRole('button', { name: 'Export and compare' }).click();
      await expect(page).toHaveURL(/\/network\/migrate\/[0-9a-f-]{36}$/);
      await expect(page.getByRole('heading', { name: 'OPNsense → OpenWrt' })).toBeVisible();
      await expect(page.getByText('3 same · 1 mapped · 1 stay on the source')).toBeVisible();
      await expect(page.getByText('OpenWrt expands the alias into its 3 addresses')).toBeVisible();
      await expectRemediations(page);
    });

    await captureStep(page, story, 'review');

    await test.step('criterion 3: staging is a plan', async () => {
      await page.getByRole('button', { name: 'Stage on openwrt-lab' }).click();
      const dialog = page.getByRole('dialog');
      await expect(
        dialog.getByRole('heading', { name: 'Stage 4 items on openwrt-lab' }),
      ).toBeVisible();
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(
        page.getByText('Staged on openwrt-lab: both active, opnsense serves every client').first(),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Cut over to openwrt-lab' })).toBeDisabled();
      await page.getByRole('button', { name: 'Keep PIA port-forward refresh on opnsense' }).click();
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(page.getByRole('button', { name: 'Cut over to openwrt-lab' })).toBeEnabled();
    });

    await captureStep(page, story, 'staged');

    await test.step('criterion 4: the cut-over plan keeps the gateway up', async () => {
      await page.getByRole('button', { name: 'Cut over to openwrt-lab' }).click();
      const dialog = page.getByRole('dialog');
      await expect(
        dialog.getByRole('heading', { name: 'Cut over from opnsense to openwrt-lab' }),
      ).toBeVisible();
      await expect(dialog.getByText('DHCP points clients at openwrt-lab')).toBeVisible();
      await expect(dialog.getByText('Stays up the whole time; nothing restarts it')).toBeVisible();
    });

    await captureStep(page, story, 'cutover-plan');

    await test.step('criterion 5: the target takes over', async () => {
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(
        page.getByText('openwrt-lab is active · opnsense is ready for rollback'),
      ).toBeVisible();
    });

    await captureStep(page, story, 'cut-over');

    await test.step('criterion 6: rollback is a typed plan and the migration stays listed', async () => {
      await page.getByRole('button', { name: 'Roll back to opnsense' }).click();
      const dialog = page.getByRole('dialog');
      await expect(
        dialog.getByText('Stays up; the gateway is never taken down by a rollback'),
      ).toBeVisible();
      await dialog.getByRole('textbox').fill('migration/opnsense');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(
        page.getByText('Rolled back: opnsense is active again; openwrt-lab keeps the staged copy'),
      ).toBeVisible();
    });

    await captureStep(page, story, 'rolled-back');

    await test.step('criterion 7: the server lists the migration in progress', async () => {
      await page
        .getByRole('navigation', { name: 'Network' })
        .getByRole('link', { name: 'Migrate' })
        .click();
      await expect(page.getByRole('link', { name: 'OPNsense → OpenWrt' })).toBeVisible();
    });
  });
});
