import { expect, test } from '@playwright/test';
import { expectRemediations } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator, viewer } from './journeys/mock';

const story = 'services/see-libraries';

test.describe('See libraries', () => {
  test('As a member, I want every media library in one list whichever app serves it, and as an admin to fix its problems, so that the libraries are complete.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/libraries');

    await test.step('criterion 1: libraries from every app', async () => {
      const list = page.getByRole('list', { name: 'Libraries' });
      for (const text of ['Audiobookshelf · 1,204 books', 'Komga', 'Jellyfin', 'Navidrome'])
        await expect(list).toContainText(text);
    });

    await captureStep(page, story, 'libraries');

    await test.step('criterion 2: series gaps name the missing items and open a plan', async () => {
      await expect(page.getByText('The Expanse is missing books 4 and 7')).toBeVisible();
      await expectRemediations(page);
    });
  });

  test('criterion 3: a member without admin sees the libraries with no actions', async ({
    page,
  }) => {
    await mockOrca(page, { user: viewer });
    await page.goto('/libraries');
    await expect(page.getByRole('list', { name: 'Libraries' })).toContainText('Komga');
    await expect(page.getByRole('button', { name: 'Scan Audiobooks' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Search for the missing books' })).toHaveCount(0);
  });
});
