import { expect, test } from '@playwright/test';
import { captureStep } from './journeys/capture';
import { mockOrca, operator } from './journeys/mock';

const story = 'storage/replicate-shares';

test.describe('Replicate shares', () => {
  test('As an operator, I want each replication between storage servers (willow and maple) with its sync state, conflicts and last verify, and to verify, resolve conflicts and promote the standby, so that either server can take over a share safely.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/storage/replication');

    await test.step('criterion 1: each pair with state, sync and policy', async () => {
      await expect(page.getByRole('heading', { name: 'media: willow ↔ maple' })).toBeVisible();
      await expect(
        page.getByText('maple is 1,204 files (38 GB) behind · syncing at 110 MB/s'),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: 'backups: maple → willow' })).toBeVisible();
    });

    await captureStep(page, story, 'status');

    await test.step('criterion 2: conflicts resolve one at a time', async () => {
      await page.getByRole('button', { name: 'Resolve 3 conflicts' }).click();
      await expect(page.getByText('metadata.db')).toBeVisible();
      await page.getByRole('button', { name: 'Keep both' }).first().click();
      await expect(page.getByRole('button', { name: 'Resolve 2 conflicts' })).toBeVisible();
    });

    await captureStep(page, story, 'conflicts');

    await test.step('criterion 3: verify reports what matches and what is still syncing', async () => {
      await page.getByRole('button', { name: 'Verify media' }).click();
      await expect(page.getByText(/1,204 files are still syncing to maple/)).toBeVisible();
    });

    await captureStep(page, story, 'verified');

    await test.step('criterion 4: promote previews waiting for sync and the remounts', async () => {
      await page.getByRole('button', { name: 'Promote maple' }).first().click();
      const dialog = page.getByRole('dialog');
      await expect(
        dialog.getByText('Waits until maple has synced the last 1,204 files'),
      ).toBeVisible();
      await expect(dialog.getByText('maple becomes rank 1, willow rank 2')).toBeVisible();
    });

    await captureStep(page, story, 'promote-plan');

    await test.step('criterion 5: the mounts follow the new active server', async () => {
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await expect(dialog.getByText('maple is active for media; 2 mounts follow it')).toBeVisible();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(page.getByRole('heading', { name: 'media: maple ↔ willow' })).toBeVisible();
    });

    await captureStep(page, story, 'promoted');
  });
});
