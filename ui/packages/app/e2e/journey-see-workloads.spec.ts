import { expect, test } from '@playwright/test';
import { expectNeedsAdmin, expectRemediations, setPrivacy } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator, viewer } from './journeys/mock';

const story = 'services/see-workloads';

test.describe('See workloads', () => {
  test('As an operator, I want VMs, LXCs, Docker and Podman containers, Apple containers and cloud workloads in one list, each with what its runtime offers as capabilities, so that I manage every workload the same way.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/workloads');

    await test.step('criterion 1: every runtime in one list, grouped by target', async () => {
      for (const group of [
        'frigg · Proxmox',
        'baldur · Docker',
        'bragi · Podman',
        'mint · Apple containers',
        'Cloudflare · ronin',
      ])
        await expect(page.getByRole('region', { name: group })).toBeVisible();
      await expect(page.getByRole('link', { name: 'ronin-web', exact: true })).toBeVisible();
    });

    await captureStep(page, story, 'list');

    await test.step('criterion 5: every problem shows its remediation', async () => {
      await expectRemediations(page);
    });

    await test.step('criterion 2: a workload shows its runtime capabilities', async () => {
      await page.getByRole('link', { name: 'audiobookshelf', exact: true }).click();
      await expect(
        page.getByRole('heading', { name: 'audiobookshelf', exact: true }),
      ).toBeVisible();
      const caps = page.getByRole('list', { name: 'What this runtime offers' });
      await expect(caps).toContainText('Snapshots');
      await expect(caps).toContainText('Moves with a stop, volume copy and start');
    });

    await captureStep(page, story, 'workload');

    await test.step('criterion 4: editing resources is a plan that writes meerkat', async () => {
      await page.getByRole('button', { name: 'Edit resources of audiobookshelf' }).click();
      const form = page.getByRole('form', { name: 'Edit resources of audiobookshelf' });
      await form.getByRole('spinbutton', { name: 'Memory in MB' }).fill('4096');
      await form.getByRole('button', { name: 'Preview' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading', { name: 'Resize audiobookshelf' })).toBeVisible();
      await expect(
        dialog.getByText('Writes workloads/audiobookshelf.toml in meerkat as a commit'),
      ).toBeVisible();
    });

    await captureStep(page, story, 'resize-plan');

    await test.step('criterion 4: the result names the meerkat commit', async () => {
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await expect(dialog.getByText(/meerkat commit [0-9a-f]{7} on main/)).toBeVisible();
      await dialog.getByRole('button', { name: 'Done' }).click();
    });

    await test.step('criterion 3: a container offers no snapshots', async () => {
      await page.goto('/workloads');
      await page.getByRole('link', { name: 'radarr', exact: true }).click();
      await expect(page.getByRole('region', { name: 'Snapshots' })).toHaveCount(0);
      await expect(page.getByRole('list', { name: 'What this runtime offers' })).toContainText(
        'State lives in volumes; back them up instead',
      );
    });

    await test.step('criterion 6: privacy mode aliases workload names', async () => {
      await setPrivacy(page, true);
      await expect(page.getByRole('heading', { name: 'radarr', exact: true })).toHaveCount(0);
      await expect(page.getByRole('heading', { name: /^workload-\d+$/ })).toBeVisible();
      await setPrivacy(page, false);
    });
  });

  test('A role without admin gets the server answer Needs admin', async ({ page }) => {
    await mockOrca(page, { user: viewer });
    await expectNeedsAdmin(page, '/workloads');
  });
});
