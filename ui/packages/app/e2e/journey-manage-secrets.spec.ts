import { expect, test } from '@playwright/test';
import { expectNeedsAdmin, expectRemediations, setPrivacy } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator, viewer } from './journeys/mock';

const story = 'accounts/manage-secrets';

test.describe('Manage secrets', () => {
  test('As an operator, I want every secret reference with who uses it and when it was rotated, and to rotate or replace one, so that credentials stay fresh without their values leaving the store.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/secrets');
    const list = page.getByRole('list', { name: 'Secrets' });

    await test.step('criterion 1: references with users and rotation state', async () => {
      await expect(list).toContainText('cloudflare/ronin.api');
      await expect(list).toContainText('rotation due');
    });

    await captureStep(page, story, 'secrets');

    await test.step('criterion 2: an expiring secret is rotated through a plan', async () => {
      await expectRemediations(page);
    });

    await test.step('criterion 3: replacing a value is write-only', async () => {
      await page.getByRole('button', { name: 'Replace the value of adguard.api' }).click();
      const field = page
        .getByRole('form', { name: 'Replace the value of adguard.api' })
        .getByLabel('New value');
      await expect(field).toHaveAttribute('type', 'password');
      await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    });

    await test.step('criterion 4: privacy mode aliases secret names', async () => {
      await setPrivacy(page, true);
      await expect(list).not.toContainText('cloudflare/ronin.api');
      await expect(list).toContainText(/secret-\d/);
      await setPrivacy(page, false);
    });
  });

  test('A role without admin gets the server answer Needs admin', async ({ page }) => {
    await mockOrca(page, { user: viewer });
    await expectNeedsAdmin(page, '/secrets');
  });
});
