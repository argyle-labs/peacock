import { expect, test } from '@playwright/test';
import { expectNeedsAdmin, expectRemediations, setPrivacy } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator, viewer } from './journeys/mock';

const story = 'fleet/browse-topology';

test.describe('Browse the topology tree', () => {
  test('As an operator, I want every level of the fleet in one node-link tree, from the switches and access points down to hosts, guests and containers and out to cloud accounts, filtered by the server and with a detail for any node, so that I see the whole fleet in one place.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/topology');
    const tree = page.getByRole('group', { name: 'Topology tree' });

    await test.step('criterion 1: every level the server sends is a node', async () => {
      await expect(page.getByRole('heading', { name: 'Topology', exact: true })).toBeVisible();
      for (const name of ['mikrotik', 'frigg', 'baldur', 'sonarr', 'mint', 'ronin-web'])
        await expect(tree.getByRole('button', { name: new RegExp(`^${name},`) })).toBeVisible();
    });

    await captureStep(page, story, 'tree');

    await test.step('criterion 2: a server filter shows only its subtree', async () => {
      await page
        .getByRole('navigation', { name: 'Show' })
        .getByRole('link', { name: 'baldur' })
        .click();
      await expect(tree.getByRole('button', { name: /^sonarr,/ })).toBeVisible();
      await expect(tree.getByRole('button', { name: /^opnsense,/ })).toHaveCount(0);
      await page.getByRole('link', { name: 'Everything' }).click();
    });

    await test.step('criterion 3: a node opens its detail with its actions', async () => {
      await tree.getByRole('button', { name: /^frigg,/ }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading', { name: 'frigg' })).toBeVisible();
      await expect(dialog.getByRole('link', { name: 'Open frigg in Storage' })).toBeVisible();
    });

    await captureStep(page, story, 'node');

    await test.step('criterion 4: every problem shows its remediation', async () => {
      await page.keyboard.press('Escape');
      await expectRemediations(page);
    });

    await test.step('criterion 5: privacy mode aliases names and masks addresses', async () => {
      await setPrivacy(page, true);
      await expect(tree.getByRole('button', { name: /^frigg,/ })).toHaveCount(0);
      await expect(tree.getByRole('button', { name: /^node-\d+,/ }).first()).toBeVisible();
      await expect(page.getByText('192.0.2.10')).toHaveCount(0);
      await setPrivacy(page, false);
    });
  });

  test('A role without admin gets the server answer Needs admin', async ({ page }) => {
    await mockOrca(page, { user: viewer });
    await expectNeedsAdmin(page, '/topology');
  });
});
