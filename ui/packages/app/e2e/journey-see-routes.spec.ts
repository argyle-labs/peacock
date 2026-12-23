import { expect, test } from '@playwright/test';
import { captureStep } from './journeys/capture';
import { mockOrca, operator } from './journeys/mock';

const story = 'network/see-routes';

test.describe('See and change routes', () => {
  test('As an operator, I want every route of an entity (FQDN, public FQDN, LAN IPv4/IPv6, Tailscale FQDN/IPv4/IPv6) with where each is realized in internal DNS, public DNS, tailnet DNS, the proxy and the router, and to change routes with a preview of every provider change, so that I manage reachability in one place.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/network');

    await test.step('criterion 1: entities with their routes, plus tiles', async () => {
      await expect(page.getByRole('heading', { name: 'Network', exact: true })).toBeVisible();
      await expect(page.getByText('1 entity has drift')).toBeVisible();
      await expect(page.getByRole('link', { name: 'plex' })).toBeVisible();
    });

    await captureStep(page, story, 'index');

    await test.step('criteria 2 and 3: every route against every context, and repair', async () => {
      await page.getByRole('link', { name: 'jellyfin' }).click();
      await expect(page.getByRole('heading', { name: 'jellyfin routes' })).toBeVisible();
      for (const context of ['Internal DNS', 'Public DNS', 'Tailnet DNS', 'Proxy', 'Router'])
        await expect(page.getByRole('columnheader', { name: context })).toBeVisible();
      await expect(page.getByText('Answers 192.0.2.30; the route says 192.0.2.31')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Repair drift' })).toBeVisible();
    });

    await captureStep(page, story, 'routes');

    await test.step('criterion 4: an invalid value is refused by the server', async () => {
      await page.getByRole('button', { name: 'Edit routes' }).click();
      await page.getByRole('textbox', { name: 'LAN IPv4' }).fill('192.0.2.300');
      await page.getByRole('button', { name: 'Preview changes' }).click();
      await expect(page.getByRole('alert')).toHaveText(
        '192.0.2.300: an IPv4 route takes four numbers from 0 to 255, such as 192.0.2.31',
      );
    });

    await captureStep(page, story, 'invalid');

    await test.step('criterion 5: the preview lists every provider change', async () => {
      await page.getByRole('textbox', { name: 'LAN IPv4' }).fill('192.0.2.41');
      await page.getByRole('button', { name: 'Preview changes' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText('DHCP reservation')).toBeVisible();
      await expect(dialog.getByText('Internal DNS rewrite')).toBeVisible();
      await expect(dialog.getByText('Proxy upstream')).toBeVisible();
    });

    await captureStep(page, story, 'preview');

    await test.step('criterion 5: the result names the providers changed', async () => {
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await expect(dialog.getByText('jellyfin routes changed on 3 providers')).toBeVisible();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(page.getByText('6 routes · all realized')).toBeVisible();
    });

    await captureStep(page, story, 'applied');

    await test.step('criterion 6: privacy mode masks addresses', async () => {
      await page.getByRole('button', { name: /operator/ }).click();
      await page.getByRole('menuitemcheckbox', { name: 'Privacy mode: off' }).click();
      await expect(
        page.getByText('Privacy mode: addresses are masked for screenshots.'),
      ).toBeVisible();
      await expect(page.getByText('192.0.2.41', { exact: true })).toHaveCount(0);
    });

    await captureStep(page, story, 'privacy');
  });
});
