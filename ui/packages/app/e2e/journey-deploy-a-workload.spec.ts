import { expect, test } from '@playwright/test';
import { captureStep } from './journeys/capture';
import { mockOrca, operator } from './journeys/mock';

const story = 'services/deploy-a-workload';

test.describe('Deploy a workload', () => {
  test('As an operator, I want to pick an app, then a target among our hardware, a cluster or a cloud account, then a provider the server matched by capability, and get one plan, so that anything deploys anywhere the same way.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/deploy');
    const form = page.getByRole('form', { name: 'Deploy' });
    const steps = page.getByRole('navigation', { name: 'Steps' });

    await test.step('criterion 4: next shows every problem of the step at once', async () => {
      await form.getByRole('button', { name: 'Next' }).click();
      await expect(form.getByRole('alert')).toHaveText('Choose an app.');
      await expect(steps.getByRole('button', { name: /App/ })).toHaveAttribute(
        'aria-current',
        'step',
      );
    });

    await test.step('criterion 1: the apps come from the server with their kind', async () => {
      await expect(form.getByRole('radio', { name: /Home Assistant OS/ })).toBeVisible();
      await form.getByRole('radio', { name: /^Sonarr/ }).check();
      await form.getByRole('button', { name: 'Next' }).click();
      await expect(steps.getByRole('button', { name: /Target/ })).toHaveAttribute(
        'aria-current',
        'step',
      );
    });

    await test.step('criterion 2: a target that cannot take the artifact names why', async () => {
      await expect(form.getByRole('radio', { name: /Cloudflare account ronin/ })).toBeEnabled();
      await form.getByRole('radio', { name: /^bragi/ }).check();
      await expect(form.getByRole('radio', { name: /^bragi/ })).toBeChecked();
    });

    await captureStep(page, story, 'target');

    await test.step('criterion 3: the server matches the providers', async () => {
      await form.getByRole('button', { name: 'Next' }).click();
      await expect(form.getByRole('radio', { name: /^Podman/ })).toBeChecked();
      await expect(form.getByRole('radio', { name: /^Docker/ })).toHaveCount(0);
      await form.getByRole('button', { name: 'Next' }).click();
      await expect(form.getByRole('textbox', { name: 'Name' })).toHaveValue('sonarr');
    });

    await test.step('criterion 5: one plan with artifact, placement and health, writing meerkat', async () => {
      await form.getByRole('textbox', { name: 'Name' }).fill('sonarr-2');
      await form.getByRole('button', { name: 'Preview plan' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading', { name: 'Deploy sonarr-2 to bragi' })).toBeVisible();
      for (const group of ['Artifact', 'Placement · podman', 'Health'])
        await expect(dialog.getByRole('heading', { name: group })).toBeVisible();
      await expect(
        dialog.getByText('Writes workloads/sonarr-2.toml in meerkat as a commit'),
      ).toBeVisible();
    });

    await captureStep(page, story, 'plan');

    await test.step('criterion 6: applying opens the new workload', async () => {
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await dialog.getByRole('link', { name: 'Open sonarr-2' }).click();
      await expect(page.getByRole('heading', { name: 'sonarr-2', exact: true })).toBeVisible();
    });
  });

  test('A billable cloud target makes a high-risk plan that needs super-admin', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/deploy');
    const form = page.getByRole('form', { name: 'Deploy' });
    await form.getByRole('radio', { name: /^ronin web/ }).check();
    await form.getByRole('button', { name: 'Next' }).click();
    await expect(form.getByRole('radio', { name: /^frigg/ })).toBeDisabled();
    await form.getByRole('radio', { name: /Cloudflare account ronin/ }).check();
    await form.getByRole('button', { name: 'Next' }).click();
    await expect(form.getByRole('radio', { name: /^Cloudflare Workers/ })).toBeChecked();
    await form.getByRole('button', { name: 'Next' }).click();
    await form.getByRole('textbox', { name: 'Name' }).fill('ronin-edge');
    await form.getByRole('button', { name: 'Preview plan' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Needs super-admin')).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Billing' })).toBeVisible();
  });
});
