import { expect, test } from '@playwright/test';
import { expectNeedsAdmin, expectRemediations } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator, viewer } from './journeys/mock';

const story = 'plugins/set-plugin-settings';

test.describe('Set plugin settings', () => {
  test('As an operator, I want each plugin with the seams it implements and its protected settings, set or replaced write-only, so that a plugin gets the values it needs without them ever coming back to a screen.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/plugins');

    await test.step('criterion 1: plugins with their seams and state', async () => {
      await expect(page.getByRole('list', { name: 'Plugins' })).toContainText(
        'implements account, library, service',
      );
    });

    await captureStep(page, story, 'plugins');

    await test.step('criterion 2: a plugin outside the seams shows its remediation', async () => {
      await expectRemediations(page);
    });

    await test.step('criterion 3: the protected settings show set or empty, never a value', async () => {
      await page.getByRole('link', { name: 'audiobookshelf' }).click();
      const store = page.getByRole('list', { name: 'Protected settings' });
      await expect(store).toContainText('Set · changed 3 days ago');
      await expect(store).toContainText('Empty');
    });

    await captureStep(page, story, 'store');

    await test.step('criterion 4: setting a value is write-only and a plan', async () => {
      await page.getByRole('button', { name: 'Set Webhook secret' }).click();
      const form = page.getByRole('form', { name: 'Set Webhook secret' });
      await expect(form.getByLabel('Webhook secret')).toHaveAttribute('type', 'password');
      await form.getByLabel('Webhook secret').fill('hook-value-1');
      await form.getByRole('button', { name: 'Preview' }).click();
      await expect(
        page
          .getByRole('dialog')
          .getByText('Stored encrypted in the plugin store of audiobookshelf'),
      ).toBeVisible();
    });
  });

  test('A role without admin gets the server answer Needs admin', async ({ page }) => {
    await mockOrca(page, { user: viewer });
    await expectNeedsAdmin(page, '/plugins');
  });
});
