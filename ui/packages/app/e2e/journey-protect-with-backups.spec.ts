import { expect, test } from '@playwright/test';
import { expectNeedsAdmin, expectRemediations } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator, viewer } from './journeys/mock';

const story = 'storage/protect-with-backups';

test.describe('Protect with backups', () => {
  test('As an operator, I want to see what is backed up, how, where and when it was last verified, and to fix a failing backup from its remediation, so that every workload can be restored.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/backups');

    await test.step('criterion 1: coverage lists how, where, when and the checksum', async () => {
      const coverage = page.getByRole('list', { name: 'Coverage' });
      await expect(coverage).toContainText('vzdump nightly to maple · last night');
      await expect(coverage).toContainText('failing');
    });

    await test.step('criterion 3: datastores show server usage', async () => {
      await expect(page.getByRole('list', { name: 'Datastores' })).toContainText('3.8 TB of 4 TB');
    });

    await test.step('criterion 5: jobs show their meerkat source', async () => {
      await expect(page.getByRole('list', { name: 'Jobs' })).toContainText(
        'backups/jobs/nightly.toml',
      );
    });

    await captureStep(page, story, 'coverage');

    await test.step('criterion 2: a stale backup is fixed from its remediation', async () => {
      await expectRemediations(page);
      await page
        .getByRole('button', { name: 'Prune maple to the last 10 snapshots' })
        .first()
        .click();
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(page.getByRole('list', { name: 'Datastores' })).toContainText('2.4 TB of 4 TB');
      await page.getByRole('button', { name: 'Back up home-assistant now' }).click();
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(page.getByRole('list', { name: 'Needs attention' })).toHaveCount(0);
    });

    await test.step('criterion 4: restore is a typed-confirmation plan with a safety snapshot', async () => {
      await page.getByRole('button', { name: 'Restore jellyfin' }).click();
      const form = page.getByRole('form', { name: 'Restore jellyfin' });
      await form.getByRole('combobox', { name: 'Snapshot' }).selectOption({ index: 1 });
      await form.getByRole('button', { name: 'Preview' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading', { name: 'Safety' })).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'Confirm' })).toBeDisabled();
    });

    await captureStep(page, story, 'restore-plan');
  });

  test('A role without admin gets the server answer Needs admin', async ({ page }) => {
    await mockOrca(page, { user: viewer });
    await expectNeedsAdmin(page, '/backups');
  });
});
