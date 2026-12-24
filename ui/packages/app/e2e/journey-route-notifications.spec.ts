import { expect, test } from '@playwright/test';
import { expectNeedsAdmin, expectRemediations } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator, viewer } from './journeys/mock';

const story = 'notifications/route-notifications';

test.describe('Route notifications', () => {
  test('As an operator, I want the channels orca sends to and which events go where, and to fix a failing channel, so that alerts reach me.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/notifications');

    await test.step('criterion 1 and 2: channels with state and rules from meerkat', async () => {
      await expect(page.getByRole('list', { name: 'Channels' })).toContainText('failing');
      await expect(page.getByRole('list', { name: 'Rules' })).toContainText('notify/rules.toml');
    });

    await captureStep(page, story, 'channels');

    await test.step('criterion 3: the secret is write-only and never shown back', async () => {
      await expectRemediations(page);
      await page.getByRole('button', { name: 'Replace the SMTP password' }).click();
      const form = page.getByRole('form', { name: 'Replace the SMTP password' });
      const field = form.getByLabel('SMTP password');
      await expect(field).toHaveAttribute('type', 'password');
      await expect(field).toHaveValue('');
      await field.fill('correct horse battery');
      await form.getByRole('button', { name: 'Preview' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText('New value, stored encrypted')).toBeVisible();
      await expect(dialog.getByText('correct horse battery')).toHaveCount(0);
    });
  });

  test('A role without admin gets the server answer Needs admin', async ({ page }) => {
    await mockOrca(page, { user: viewer });
    await expectNeedsAdmin(page, '/notifications');
  });
});
