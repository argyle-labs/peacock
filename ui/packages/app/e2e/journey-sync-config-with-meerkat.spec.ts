import { expect, test } from '@playwright/test';
import { expectNeedsAdmin, expectRemediations } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator, viewer } from './journeys/mock';

const story = 'fleet/sync-config-with-meerkat';

test.describe('Sync config with meerkat', () => {
  test('As an operator, I want every change from meerkat listed with its validation, its plan and whether it applied or waits for approval, and drift between git and live shown with its fixes, so that a git merge and the UI change the same state the same way.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/changes');
    const merges = page.getByRole('list', { name: 'Changes from meerkat' });
    const dialog = page.getByRole('dialog');

    await test.step('criterion 1: drift shows both values and two fixes', async () => {
      await expect(page.getByText(/Git says 4,096 MB/)).toBeVisible();
      await expect(page.getByRole('button', { name: 'Write live to git' })).toBeVisible();
      await expectRemediations(page);
    });

    await test.step('criterion 4: a billable change from a merge is held for super-admin', async () => {
      await expect(merges).toContainText('held for approval');
      await page
        .getByRole('button', { name: 'Approve Merge 44: ronin container on Cloudflare' })
        .click();
      await expect(dialog.getByText('Needs super-admin')).toBeVisible();
      await dialog.getByRole('button', { name: 'Cancel' }).click();
    });

    await captureStep(page, story, 'changes');

    await test.step('criterion 2: pulling lists each commit with all its validation errors', async () => {
      await page.getByRole('button', { name: 'Pull meerkat now' }).click();
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(merges).toContainText('Merge 45: jellyfin memory to 4 GB');
      await expect(merges).toContainText('3 errors');
      await expect(merges).toContainText('path must be absolute');
      await expect(merges).toContainText('is not in the fleet');
    });

    await captureStep(page, story, 'pulled');

    await test.step('criterion 3: a valid commit applies through a plan naming its merge', async () => {
      await page.getByRole('button', { name: 'Apply Merge 45: jellyfin memory to 4 GB' }).click();
      await expect(
        dialog.getByText('From Merge 45: jellyfin memory to 4 GB, merged by operator'),
      ).toBeVisible();
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(page.getByText(/Git says 4,096 MB/)).toHaveCount(0);
    });
  });

  test('A role without admin gets the server answer Needs admin', async ({ page }) => {
    await mockOrca(page, { user: viewer });
    await expectNeedsAdmin(page, '/changes');
  });
});
