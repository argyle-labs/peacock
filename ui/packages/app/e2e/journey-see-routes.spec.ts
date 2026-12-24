import { expect, test } from '@playwright/test';
import { expectRemediations, setPrivacy } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator } from './journeys/mock';

const story = 'network/see-routes';

test.describe('See and change routes', () => {
  test('As an operator, I want every route of an entity (FQDN, public FQDN, LAN IPv4/IPv6, Tailscale FQDN/IPv4/IPv6) with where each is realized in internal DNS, public DNS, tailnet DNS, the proxy and the router, and to change routes with a preview of every provider change, so that I manage reachability in one place.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/network');

    await test.step('criterion 1: entities with their routes, plus tiles and remediations', async () => {
      await expect(page.getByRole('heading', { name: 'Network', exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: '2 need attention' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'plex' })).toBeVisible();
      await expectRemediations(page);
    });

    await captureStep(page, story, 'index');

    await test.step('criteria 2 and 3: every route against every context, and repair', async () => {
      await page.getByRole('link', { name: 'jellyfin', exact: true }).click();
      await expect(page).toHaveURL(/\/network\/entities\/[0-9a-f-]{36}$/);
      await expect(page.getByRole('heading', { name: 'jellyfin routes' })).toBeVisible();
      for (const context of ['Internal DNS', 'Public DNS', 'Tailnet DNS', 'Proxy', 'Router'])
        await expect(page.getByRole('columnheader', { name: context })).toBeVisible();
      await expect(page.getByText('Answers 192.0.2.30; the route says 192.0.2.31')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Repair drift of jellyfin' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Open the service jellyfin' })).toHaveAttribute(
        'href',
        /^\/services\/[0-9a-f-]{36}$/,
      );
    });

    await captureStep(page, story, 'routes');

    await test.step('criterion 4: an invalid value is refused by the server, next to its route', async () => {
      await page.getByRole('button', { name: 'Edit routes of jellyfin' }).click();
      await page.getByRole('textbox', { name: 'LAN IPv4' }).fill('192.0.2.300');
      await page.getByRole('button', { name: 'Preview changes' }).click();
      await expect(page.getByRole('alert')).toHaveText(
        '192.0.2.300: an IPv4 route takes four numbers from 0 to 255, such as 192.0.2.31',
      );
      await expect(page.getByRole('textbox', { name: 'LAN IPv4' })).toHaveAttribute(
        'aria-invalid',
        'true',
      );
    });

    await captureStep(page, story, 'invalid');

    await test.step('criterion 5: a second route of a kind, observed by default, and the provider plan', async () => {
      const editor = page.getByRole('form', { name: 'Edit routes' });
      await expect(editor.getByRole('combobox', { name: 'Add a route' })).toHaveValue('');
      await editor.getByRole('combobox', { name: 'Add a route' }).selectOption({ label: 'FQDN' });
      await editor.getByRole('button', { name: 'Add', exact: true }).click();
      await expect(editor.getByRole('textbox', { name: 'FQDN', exact: true })).toHaveCount(2);
      await expect(editor.getByRole('switch', { name: 'Register FQDN 7' })).toHaveAttribute(
        'aria-checked',
        'false',
      );
      await editor
        .getByRole('textbox', { name: 'FQDN', exact: true })
        .last()
        .fill('jf.example.net');
      await editor.getByRole('textbox', { name: 'LAN IPv4' }).fill('192.0.2.41');
      await editor.getByRole('button', { name: 'Preview changes' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText('DHCP reservation')).toBeVisible();
      await expect(dialog.getByText('Internal DNS rewrite')).toBeVisible();
      await expect(dialog.getByText('Proxy upstream')).toBeVisible();
      await expect(
        dialog.getByText('Route recorded, not registered with any provider'),
      ).toBeVisible();
      await expect(dialog.getByText('cloudflare')).toHaveCount(0);
    });

    await captureStep(page, story, 'preview');

    await test.step('criterion 5: the result names the providers changed', async () => {
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await expect(dialog.getByText('jellyfin routes changed on 4 providers')).toBeVisible();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(page.getByText('7 routes · all realized')).toBeVisible();
    });

    await captureStep(page, story, 'applied');

    await test.step('criterion 6: privacy mode masks addresses and aliases names', async () => {
      await setPrivacy(page, true);
      await expect(
        page.getByText('Privacy mode: addresses are masked for screenshots.'),
      ).toBeVisible();
      await expect(page.getByText('192.0.2.41', { exact: true })).toHaveCount(0);
      await expect(page.getByRole('heading', { name: /^media-\d+ routes$/ })).toBeVisible();
      await expect(page.getByText('jellyfin')).toHaveCount(0);
    });

    await captureStep(page, story, 'privacy');
  });

  test('Privacy aliases stay the same across screens and inside the plan', async ({ page }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/network');
    await setPrivacy(page, true);
    const alias = await page
      .getByRole('link', { name: /^media-\d+$/ })
      .first()
      .textContent();
    await page
      .getByRole('link', { name: alias ?? '' })
      .first()
      .click();
    await expect(page.getByRole('heading', { name: `${alias ?? ''} routes` })).toBeVisible();
    await page.getByRole('button', { name: `Repair drift of ${alias ?? ''}` }).click();
    const dialog = page.getByRole('dialog');
    await expect(
      dialog.getByRole('heading', { name: `Repair drift for ${alias ?? ''}` }),
    ).toBeVisible();
    await expect(dialog.getByText('192.0.2.31')).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await page
      .getByRole('navigation', { name: 'Network' })
      .getByRole('link', { name: 'Routes' })
      .click();
    await expect(page.getByRole('link', { name: alias ?? '' }).first()).toBeVisible();
    await page.reload();
    await expect(page.getByRole('link', { name: alias ?? '' }).first()).toBeVisible();
  });
});
