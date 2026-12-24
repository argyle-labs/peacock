import { expect, test } from '@playwright/test';
import { expectRemediations } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator } from './journeys/mock';

const story = 'storage/manage-mounts';

test.describe('Manage mounts', () => {
  test('As an operator, I want each NFS or SMB mount with its ranked sources, every context that consumes it and its failover history, and to re-rank sources and mount into more contexts, so that shares stay mounted from the best source everywhere they are used.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/storage/mounts');

    await test.step('criteria 1 and 2: mounts with sources, consumers and writes denied', async () => {
      await expect(page.getByRole('link', { name: 'media on frigg', exact: true })).toBeVisible();
      await expect(page.getByText('writes denied', { exact: true })).toBeVisible();
      await expect(
        page.getByText('On maple (rank 2) since 3 hours ago · failback to willow waits for idle'),
      ).toBeVisible();
      await expect(page.getByRole('link', { name: /^Open / })).toHaveCount(0);
      await expectRemediations(page);
    });

    await captureStep(page, story, 'list');

    await test.step('criteria 4, 5, 7 and 8: sources, test, consumers and timeline', async () => {
      await page.getByRole('link', { name: 'media on frigg', exact: true }).click();
      await expect(page).toHaveURL(/\/storage\/mounts\/[0-9a-f-]{36}$/);
      await expect(page.getByRole('heading', { name: 'media on frigg' })).toBeVisible();
      await page.getByRole('button', { name: 'Test willow' }).click();
      await expect(
        page.getByRole('status').filter({ hasText: 'willow answers in 1.8 ms' }),
      ).toBeVisible();
      await expect(page.getByText('/mnt/media → /media')).toBeVisible();
      await expect(
        page.getByText('Failback to willow waits for idle', { exact: true }),
      ).toBeVisible();
      await expect(page.getByText('None: NFS uses host access')).toBeAttached();
    });

    await captureStep(page, story, 'sources');

    await test.step('criterion 3: reorder and preview a plan for every mount of the share', async () => {
      await page.getByRole('button', { name: 'Reorder maple, position 2 of 2' }).press('ArrowUp');
      await expect(page.getByText('maple is now 1 of 2')).toBeAttached();
      await page.getByRole('button', { name: 'Save order' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText('maple becomes rank 1')).toBeVisible();
      await expect(dialog.getByText('frigg /mnt/media')).toBeVisible();
      await expect(dialog.getByText('baldur /mnt/media')).toBeVisible();
    });

    await captureStep(page, story, 'rank-plan');

    await test.step('criterion 3: the new order applies', async () => {
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await expect(
        dialog.getByText('Ranked maple then willow for share media on 2 mounts'),
      ).toBeVisible();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(page.getByText('Ranked maple, willow')).toBeVisible();
    });

    await captureStep(page, story, 'ranked');

    await test.step('criterion 6: use the mount in another context', async () => {
      await page.getByRole('button', { name: 'Use media on frigg in another context' }).click();
      const form = page.getByRole('form', { name: 'Use media in another context' });
      await form.getByRole('combobox', { name: 'Guest or container' }).selectOption({
        label: 'LXC audiobookshelf',
      });
      await form.getByRole('textbox', { name: 'Path inside' }).fill('/media');
      await form.getByRole('button', { name: 'Preview' }).click();
      const dialog = page.getByRole('dialog');
      await expect(
        dialog.getByRole('heading', { name: 'Use media in LXC audiobookshelf' }),
      ).toBeVisible();
      await expect(
        dialog.getByText('Add mount point /mnt/media → /media to LXC audiobookshelf').first(),
      ).toBeVisible();
    });

    await captureStep(page, story, 'context-plan');

    await test.step('criterion 6: the new consumer appears once applied', async () => {
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(page.getByText('audiobookshelf', { exact: true })).toBeVisible();
    });

    await captureStep(page, story, 'context-added');

    await test.step('criterion 2: writes denied is repaired on the server through a plan', async () => {
      await page
        .getByRole('navigation', { name: 'Storage' })
        .getByRole('link', { name: 'Mounts' })
        .click();
      await page.getByRole('link', { name: 'books on baldur', exact: true }).click();
      await expect(page.getByText('secret:smb.books')).toBeAttached();
      await expect(page.getByText('writes denied', { exact: true }).first()).toBeVisible();
      await page.getByRole('button', { name: 'Repair permissions on books' }).click();
      await expect(page.getByRole('dialog').getByText('Owner and mode, recursively')).toBeVisible();
    });

    await captureStep(page, story, 'repair-plan');
  });

  test('An action that fails after the screen loaded shows a page alert and keeps the screen', async ({
    page,
  }) => {
    await mockOrca(
      page,
      { user: operator },
      {
        '/api/v1/action.plan': () => ({
          status: 503,
          json: { kind: 'unavailable', message: 'orca is restarting; try again in a minute' },
        }),
      },
    );
    await page.goto('/storage/mounts');
    await page.getByRole('link', { name: 'books on baldur', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'books on baldur' })).toBeVisible();
    await page.getByRole('button', { name: 'Remount books on baldur' }).first().click();
    await expect(page.getByRole('alert')).toHaveText('orca is restarting; try again in a minute');
    await expect(page.getByRole('heading', { name: 'books on baldur' })).toBeVisible();
  });

  test('A field the server refuses shows its error next to the field', async ({ page }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/storage/mounts');
    await page.getByRole('link', { name: 'books on baldur', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'books on baldur' })).toBeVisible();
    await page.getByRole('button', { name: 'Edit mount books on baldur' }).click();
    const form = page.getByRole('form', { name: 'Edit mount books on baldur' });
    await form.getByRole('textbox', { name: 'Credential' }).fill('hunter2');
    await form.getByRole('button', { name: 'Preview' }).click();
    await expect(form.getByRole('alert')).toHaveText(
      'A credential is a secret reference that starts with secret:',
    );
    await expect(form.getByRole('textbox', { name: 'Credential' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });
});
