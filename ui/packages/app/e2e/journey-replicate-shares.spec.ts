import { expect, test } from '@playwright/test';
import { expectRemediations } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator } from './journeys/mock';

const story = 'storage/replicate-shares';

test.describe('Replicate shares', () => {
  test('As an operator, I want each replication between storage servers (willow and maple) with its sync state, conflicts and last verify, and to verify, resolve conflicts and promote the standby, so that either server can take over a share safely.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/storage/replication');
    const pair = (name: string) =>
      page.locator('.pair').filter({ has: page.getByRole('heading', { name }) });

    await test.step('criterion 1: each pair with state, sync and the server reason', async () => {
      await expect(page.getByRole('heading', { name: 'media: willow ↔ maple' })).toBeVisible();
      await expect(
        page.getByText('maple is 1,204 files (38 GB) behind · stalled for 6 hours'),
      ).toBeVisible();
      await expect(
        pair('media: willow ↔ maple').getByText('stalled', { exact: true }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: 'backups: maple → willow' })).toBeVisible();
      await expectRemediations(page);
    });

    await test.step('criterion 1: promote waits for sync and states why', async () => {
      const media = pair('media: willow ↔ maple');
      await expect(media.getByRole('button', { name: 'Promote maple for media' })).toBeDisabled();
      await expect(
        media.getByText('Promote maple: maple is 38 GB behind; promote after it catches up'),
      ).toBeVisible();
    });

    await captureStep(page, story, 'status');

    await test.step('criterion 2: each conflicting file resolves through a plan', async () => {
      const books = pair('books: willow ↔ maple');
      await expect(books.getByText('metadata.db')).toBeVisible();
      await books.getByRole('button', { name: 'Keep willow copy of metadata.db' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText('destructive')).toBeVisible();
      await expect(
        dialog.getByText("Permanent: maple's version is not kept (versioning is off)."),
      ).toBeVisible();
      await dialog.getByRole('button', { name: 'Cancel' }).click();
      await books.getByRole('button', { name: 'Keep both copies of metadata.db' }).click();
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(page.getByText('2 conflicts · both sides changed the same files')).toBeVisible();
    });

    await captureStep(page, story, 'conflicts');

    await test.step('criterion 3: verify reports what matches and what is missing', async () => {
      await page.getByRole('button', { name: 'Verify media' }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(
        pair('media: willow ↔ maple').getByText(
          'just now: checksums match on 47,006 files; 1,204 files are missing on maple',
        ),
      ).toBeVisible();
    });

    await captureStep(page, story, 'verified');

    await test.step('criterion 4: promote previews the remounts', async () => {
      await page.getByRole('button', { name: 'Promote willow for backups' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText('willow becomes rank 1, maple rank 2')).toBeVisible();
      await expect(dialog.getByText('Remounts from willow when idle')).toBeVisible();
    });

    await captureStep(page, story, 'promote-plan');

    await test.step('criterion 5: the roles switch and the mounts follow', async () => {
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await expect(
        dialog.getByText('willow is active for backups; 1 mount follows it'),
      ).toBeVisible();
      await dialog.getByRole('button', { name: 'Done' }).click();
      const backups = pair('backups: willow → maple');
      await expect(backups).toBeVisible();
      await expect(backups.getByRole('definition').first()).toHaveText('willow');
      await expect(
        backups.getByRole('button', { name: 'Promote maple for backups' }),
      ).toBeEnabled();
    });

    await captureStep(page, story, 'promoted');
  });

  test('A stalled pair is repaired from its remediation and is then behind, not syncing', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/storage/replication');
    await expect(page.getByRole('link', { name: 'Open the logs' })).toHaveAttribute(
      'href',
      /^\/logs\/[0-9a-f-]{36}$/,
    );
    await page.getByRole('button', { name: 'Repair permissions on maple' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Confirm' }).click();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(
      page.getByText('maple is catching up · 1,204 files left at 110 MB/s, about 6 minutes'),
    ).toBeVisible();
    await expect(page.getByText('behind', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Open the logs' }).click();
    await expect(page.getByRole('heading', { name: 'Logs of replication media' })).toBeVisible();
  });

  test('Editing books to one-way with an exclude and a second folder previews every effect and applies', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/storage/replication');
    await page.getByRole('button', { name: 'Edit replication books' }).click();
    const editor = page.getByRole('form', { name: 'Edit replication books' });
    await editor.getByRole('radio', { name: 'One-way from willow' }).check();
    await editor.getByRole('button', { name: 'Add to Ignore patterns' }).click();
    await editor.getByRole('textbox', { name: 'Ignore patterns 1' }).fill('*.tmp');
    await editor.getByRole('button', { name: 'Add a folder' }).click();
    await editor.getByRole('textbox', { name: 'Folder label' }).last().fill('audiobooks');
    await editor
      .getByRole('combobox', { name: 'willow root' })
      .last()
      .selectOption({ label: 'share audiobooks' });
    await editor
      .getByRole('combobox', { name: 'maple root' })
      .last()
      .selectOption({ label: 'dataset tank/audiobooks' });
    await editor.getByRole('button', { name: 'Preview changes' }).click();
    const dialog = page.getByRole('dialog');
    await expect(
      dialog.getByText('One-way from willow: maple stops sending and receives only'),
    ).toBeVisible();
    await expect(
      dialog.getByText("maple take willow's version of the 3 files that differ now"),
    ).toBeVisible();
    await expect(dialog.getByText('Adds *.tmp')).toBeVisible();
    await expect(dialog.getByText('folder audiobooks')).toBeVisible();
    await expect(dialog.getByText('high risk')).toBeVisible();
    await dialog.getByRole('button', { name: 'Confirm' }).click();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('heading', { name: 'books: willow → maple' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Folders of books' })).toContainText('audiobooks');
    await expect(page.getByRole('list', { name: 'Ignored by books' })).toContainText('*.tmp');
  });

  test('The editor shows a server validation error next to its field', async ({ page }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/storage/replication');
    await page.getByRole('button', { name: 'Add replication' }).click();
    const editor = page.getByRole('form', { name: 'Add replication' });
    await editor.getByRole('button', { name: 'Preview changes' }).click();
    await expect(editor.getByRole('alert')).toHaveText('Name the replication, such as books.');
  });
});
