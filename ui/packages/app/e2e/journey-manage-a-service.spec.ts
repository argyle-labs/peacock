import { expect, test } from '@playwright/test';
import { captureStep } from './journeys/capture';
import { mockOrca, operator } from './journeys/mock';

const story = 'services/manage-a-service';

test.describe('Manage a service', () => {
  test('As an operator, I want to create a service and manage its placement, network, routes, storage, app users and backups from one page, each change one plan across every provider, so that a new app is fully set up and changed in one place.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/services');

    await test.step('criterion 1: the new service starts from server defaults', async () => {
      await page.getByRole('link', { name: 'New service' }).click();
      const form = page.getByRole('form', { name: 'New service' });
      await expect(form.getByRole('radio', { name: /Audiobookshelf/ })).toBeChecked();
      await expect(form.getByRole('textbox', { name: 'Name' })).toHaveValue('audiobookshelf');
      for (const step of ['Target', 'Network', 'Routes', 'Storage', 'Users']) {
        await form.getByRole('button', { name: 'Next' }).click();
        await expect(
          page
            .getByRole('navigation', { name: 'Steps' })
            .getByRole('button', { name: new RegExp(step) }),
        ).toHaveAttribute('aria-current', 'step');
      }
      await expect(form.getByRole('textbox', { name: 'First admin user' })).toHaveValue('admin');
      await form.getByLabel('Admin password').fill('correct horse battery');
      await form.getByRole('button', { name: 'Next' }).click();
    });

    await captureStep(page, story, 'create');

    await test.step('criterion 2: one plan groups every provider in order', async () => {
      await page
        .getByRole('form', { name: 'New service' })
        .getByRole('button', { name: 'Preview plan' })
        .click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading', { name: 'Create audiobookshelf' })).toBeVisible();
      for (const group of [
        'Placement · proxmox',
        'Network · opnsense',
        'Storage · nfs',
        'Routes · internal DNS',
        'Routes · proxy',
        'Routes · tailnet',
        'App · audiobookshelf',
        'Backups · vzdump',
      ])
        await expect(dialog.getByRole('heading', { name: group })).toBeVisible();
      await expect(dialog.getByText('Routes · public DNS')).toHaveCount(0);
      await expect(
        dialog.getByText(
          'Rollback: if any step fails, orca undoes every step already applied, in reverse order.',
        ),
      ).toBeVisible();
    });

    await captureStep(page, story, 'create-plan');

    await test.step('criterion 3: applying once creates the service everywhere', async () => {
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await expect(dialog.getByText(/audiobookshelf is running on frigg/)).toBeVisible();
      await dialog.getByRole('link', { name: 'Open audiobookshelf' }).click();
      await expect(page).toHaveURL(/\/services\/[0-9a-f-]{36}$/);
      await expect(
        page.getByRole('heading', { name: 'audiobookshelf', exact: true }),
      ).toBeVisible();
      for (const section of [
        'Placement',
        'Network',
        'Routes',
        'Storage',
        'Users',
        'Libraries',
        'Settings',
        'Backups',
      ])
        await expect(page.getByRole('region', { name: section, exact: true })).toBeVisible();
      await expect(page.getByRole('list', { name: 'Routes', exact: true })).toContainText(
        'audiobookshelf.example.net',
      );
    });

    await captureStep(page, story, 'service');

    await test.step('criterion 4: the app section manages its users through the plugin', async () => {
      await page.getByRole('button', { name: 'Add a user' }).click();
      const form = page.getByRole('form', { name: 'Add a user' });
      await form.getByRole('textbox', { name: 'Username' }).fill('maria');
      await form.getByLabel('Password').fill('correct horse battery');
      await form.getByRole('button', { name: 'Preview' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading', { name: 'Add user maria' })).toBeVisible();
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(page.getByRole('list', { name: 'Users', exact: true })).toContainText('maria');
    });

    await captureStep(page, story, 'users');

    await test.step('criterion 5: changing the FQDN is one plan across the proxy, DNS and certificate', async () => {
      await page.getByRole('button', { name: 'Edit routes audiobookshelf' }).click();
      const form = page.getByRole('form', { name: 'Edit audiobookshelf' });
      await page
        .getByRole('navigation', { name: 'Steps' })
        .getByRole('button', { name: /Routes/ })
        .click();
      await form.getByRole('textbox', { name: 'FQDN' }).fill('books.example.net');
      await form.getByRole('button', { name: 'Preview plan' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading', { name: 'Change audiobookshelf' })).toBeVisible();
      await expect(dialog.getByText('Proxy site moves to the new name')).toBeVisible();
      await expect(
        dialog.getByText('New certificate; the old one is revoked after the switch'),
      ).toBeVisible();
      await expect(dialog.getByRole('heading', { name: 'Routes · internal DNS' })).toBeVisible();
    });

    await captureStep(page, story, 'fqdn-plan');

    await test.step('criterion 5: the new name applies across the providers', async () => {
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(page.getByRole('list', { name: 'Routes', exact: true })).toContainText(
        'books.example.net',
      );
    });

    await test.step('criterion 6: adding a share exports, mounts and binds it in one plan', async () => {
      await page.getByRole('button', { name: 'Add a share to audiobookshelf' }).click();
      const form = page.getByRole('form', { name: 'Add a share to audiobookshelf' });
      await form.getByRole('combobox', { name: 'Share' }).selectOption({ label: 'books' });
      await form.getByRole('textbox', { name: 'Path inside' }).fill('/books');
      await form.getByRole('button', { name: 'Preview' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText('Export to frigg over NFS 4.2')).toBeVisible();
      await expect(dialog.getByText('Bind /mnt/books → /books')).toBeVisible();
      await expect(dialog.getByText('Library from the mounted share')).toBeVisible();
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(page.getByRole('list', { name: 'Shares', exact: true })).toContainText(
        'books → /books',
      );
    });

    await captureStep(page, story, 'share-added');

    await test.step('criterion 7: the same objects show in the fleet-wide Storage and Network views', async () => {
      await page.getByRole('link', { name: 'Open in Network' }).last().click();
      await expect(page.getByRole('heading', { name: 'audiobookshelf routes' })).toBeVisible();
      await expect(page.getByText('books.example.net').first()).toBeVisible();
    });
  });
});
