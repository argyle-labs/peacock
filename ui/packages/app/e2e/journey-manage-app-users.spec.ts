import { expect, test } from '@playwright/test';
import { expectNeedsAdmin, expectRemediations, setPrivacy } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator, viewer } from './journeys/mock';

const story = 'accounts/manage-app-users';

test.describe('Manage app users', () => {
  test("As an operator, I want each person's access in every app in one place, and to change it as one plan across the apps, so that people get the right access everywhere.", async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/users');
    const people = page.getByRole('list', { name: 'People' });

    await test.step('criterion 1: each person with their access in every app', async () => {
      await expect(people).toContainText('maria');
      await expect(people).toContainText('Audiobookshelf · user');
    });

    await captureStep(page, story, 'people');

    await test.step('criterion 3: an app account with no person shows its remediation', async () => {
      await expectRemediations(page);
    });

    await test.step('criterion 2: changing access is one plan across the apps', async () => {
      await page.getByRole('button', { name: 'Edit access of maria' }).click();
      const form = page.getByRole('form', { name: 'Edit access of maria' });
      await form.getByRole('combobox', { name: 'Plex' }).selectOption('user');
      await form.getByRole('button', { name: 'Preview' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading', { name: 'Change access of maria' })).toBeVisible();
    });

    await captureStep(page, story, 'access-plan');

    await test.step('criterion 4: adding a person writes meerkat', async () => {
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Cancel' }).click();
      await page.getByRole('button', { name: 'Add a person' }).click();
      const form = page.getByRole('form', { name: 'Add a person' });
      await form.getByRole('textbox', { name: 'Username' }).fill('robin');
      await form.getByRole('button', { name: 'Preview' }).click();
      await expect(
        dialog.getByText('Writes people/people.toml in meerkat as a commit'),
      ).toBeVisible();
      await dialog.getByRole('button', { name: 'Cancel' }).click();
    });

    await test.step('criterion 5: privacy mode shows people as user 1, user 2', async () => {
      await setPrivacy(page, true);
      await expect(people).not.toContainText('maria');
      await expect(people).toContainText(/user \d/);
      await setPrivacy(page, false);
    });
  });

  test('A role without admin gets the server answer Needs admin', async ({ page }) => {
    await mockOrca(page, { user: viewer });
    await expectNeedsAdmin(page, '/users');
  });
});
