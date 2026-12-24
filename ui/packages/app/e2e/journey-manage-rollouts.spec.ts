import { expect, test } from '@playwright/test';
import { expectNeedsAdmin, expectRemediations } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator, viewer } from './journeys/mock';

const story = 'fleet/manage-rollouts';

test.describe('Manage rollouts', () => {
  test('As an operator, I want the rollout policy, the current rollout by wave and its history, and to recover a halted rollout from its remediation, so that releases reach the fleet safely.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/rollouts');

    await test.step('criterion 1: the policy and where it is declared', async () => {
      const policy = page.getByRole('region', { name: 'Policy' });
      await expect(policy).toContainText('30 minutes healthy before the next wave');
      await expect(policy).toContainText('fleet/rollout.toml');
    });

    await test.step('criterion 2: each wave with its state', async () => {
      await expect(page.getByRole('list', { name: 'Rollout of 0.2.9' })).toContainText('halted');
    });

    await captureStep(page, story, 'rollout');

    await test.step('criterion 3: a halted rollout is recovered from its remediation', async () => {
      await expectRemediations(page);
    });

    await test.step('criterion 4: editing the policy is a plan', async () => {
      await page.getByRole('button', { name: 'Edit rollout policy' }).click();
      const form = page.getByRole('form', { name: 'Edit rollout policy' });
      await form.getByRole('spinbutton', { name: 'Soak in minutes' }).fill('60');
      await form.getByRole('button', { name: 'Preview' }).click();
      await expect(
        page.getByRole('dialog').getByRole('heading', { name: 'Change rollout policy' }),
      ).toBeVisible();
    });
  });

  test('A role without admin gets the server answer Needs admin', async ({ page }) => {
    await mockOrca(page, { user: viewer });
    await expectNeedsAdmin(page, '/rollouts');
  });
});
