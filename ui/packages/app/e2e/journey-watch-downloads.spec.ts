import { expect, test } from '@playwright/test';
import { expectRemediations } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator, viewer } from './journeys/mock';

const story = 'services/watch-downloads';

test.describe('Watch downloads', () => {
  test('As a member, I want the download queue with progress, what is wanted and the download clients, and as an admin to fix a stuck download from its remediation, so that wanted items arrive.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/downloads');

    await test.step('criterion 1: the queue shows server progress', async () => {
      await expect(page.getByRole('list', { name: 'Queue' })).toContainText('64% · 12 min left');
    });

    await test.step('criterion 3: clients show whether the port matches the VPN', async () => {
      await expect(page.getByRole('list', { name: 'Download clients' })).toContainText(
        'port matches VPN',
      );
    });

    await captureStep(page, story, 'queue');

    await test.step('criterion 2: a stuck download names its cause and opens a plan', async () => {
      await expect(page.getByText('The only release has no seeders.')).toBeVisible();
      await expectRemediations(page);
    });
  });

  test('criterion 4: a member without admin sees the queue with no actions', async ({ page }) => {
    await mockOrca(page, { user: viewer });
    await page.goto('/downloads');
    await expect(page.getByRole('list', { name: 'Queue' })).toContainText('Dune Messiah');
    await expect(page.getByRole('button', { name: /Blocklist/ })).toHaveCount(0);
  });
});
