import { expect, test } from '@playwright/test';
import { captureStep } from './journeys/capture';
import { mockOrca, operator } from './journeys/mock';

const story = 'storage/manage-disks';

test.describe('Manage disks', () => {
  test('As an operator, I want every disk on Unraid, Proxmox and Linux in one list, with health, role and what uses it, and guarded actions, so that I can look after disks without a vendor UI and never erase one by accident.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/storage/disks');

    await test.step('criterion 1: disks grouped by system with a headline and health', async () => {
      await expect(page.getByText('14 disks · 1 warning')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'willow' })).toBeVisible();
      await expect(page.getByText('Array disk 4 · 8 pending sectors, rising')).toBeVisible();
    });

    await captureStep(page, story, 'inventory');

    await test.step('criteria 2 and 3: details and server-held actions', async () => {
      await page
        .getByRole('navigation', { name: 'Scope' })
        .getByRole('link', { name: 'frigg' })
        .click();
      await expect(page.getByRole('heading', { name: 'Disks on frigg' })).toBeVisible();
      await page.getByRole('button', { name: 'Details for frigg nvme0n1' }).click();
      await expect(page.getByText('Format: Holds ZFS rpool')).toBeVisible();
      await page.getByRole('button', { name: 'Details for frigg nvme1n1' }).click();
      await expect(page.getByText('Short test passed')).toBeVisible();
    });

    await captureStep(page, story, 'detail');

    await test.step('criterion 4: a destructive plan lists every erase step first', async () => {
      await page.getByRole('button', { name: 'Format' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText('destructive')).toBeVisible();
      await expect(dialog.getByText('Permanent: the erased data is gone for good.')).toBeVisible();
      await expect(dialog.getByText('Type frigg/nvme1n1 to confirm')).toBeVisible();
    });

    await captureStep(page, story, 'format-plan');

    await test.step('criterion 5: a wrong phrase is refused by the server', async () => {
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('textbox').fill('nvme1n1');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await expect(dialog.getByRole('alert')).toHaveText('Type frigg/nvme1n1 exactly to confirm.');
    });

    await captureStep(page, story, 'mismatch');

    await test.step('criterion 6: the right phrase runs once and shows the result', async () => {
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('textbox').fill('frigg/nvme1n1');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await expect(
        dialog.getByText('Formatted nvme1n1 on frigg as ext4 and added storage scratch'),
      ).toBeVisible();
      await expect(dialog.getByText(/Audit record audit-\d+/)).toBeVisible();
    });

    await captureStep(page, story, 'formatted');
  });
});
