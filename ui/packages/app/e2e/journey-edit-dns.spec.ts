import { expect, test } from '@playwright/test';
import { expectRemediations } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, operator } from './journeys/mock';

const story = 'network/edit-dns';

test.describe('Edit DNS', () => {
  test('As an operator, I want one DNS editor across AdGuard, Unbound, Cloudflare and Tailscale, and a checker that shows what a name resolves to internally, on the tailnet and publicly, so that names answer what their routes say.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/network/dns');

    await test.step('criteria 1 and 5: records with drift and its remediation; providers one level deeper', async () => {
      await expect(page.getByRole('heading', { name: 'DNS', exact: true })).toBeVisible();
      await expect(
        page.getByRole('link', { name: '1 record differs from its route' }),
      ).toBeVisible();
      await expect(page.getByText('Providers, blocklists and upstreams')).toBeVisible();
      await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('');
      await expectRemediations(page);
    });

    await captureStep(page, story, 'records');

    await test.step('criterion 2: each context answer against the route', async () => {
      await page.getByRole('textbox', { name: 'Name' }).fill('jellyfin.example.net');
      await page.getByRole('button', { name: 'Check' }).click();
      const answers = page.getByRole('list', { name: 'Answers' });
      await expect(answers.getByText('Route says 192.0.2.31')).toHaveCount(2);
      await expect(answers.getByText('no record')).toBeVisible();
    });

    await captureStep(page, story, 'resolve');

    await test.step('criterion 3: a route-owned record changes on its route', async () => {
      await page.getByRole('button', { name: 'Add a record' }).click();
      const form = page.getByRole('form', { name: 'Add a record' });
      await expect(form.getByRole('combobox', { name: 'Provider' })).toHaveValue(/[0-9a-f-]{36}/);
      await expect(form.getByRole('textbox', { name: 'Record name' })).toHaveValue('');
      await form.getByRole('textbox', { name: 'Record name' }).fill('jellyfin.example.net');
      await form.getByRole('textbox', { name: 'Value' }).fill('192.0.2.31');
      await form.getByRole('button', { name: 'Preview' }).click();
      await expect(form.getByRole('alert')).toHaveText(
        'jellyfin.example.net belongs to the routes of jellyfin; change it on the route',
      );
    });

    await captureStep(page, story, 'route-owned');

    await test.step('criterion 4: other records change through a plan', async () => {
      const form = page.getByRole('form', { name: 'Add a record' });
      await form.getByRole('combobox', { name: 'Provider' }).selectOption({ label: 'cloudflare' });
      await form.getByRole('textbox', { name: 'Record name' }).fill('_atproto.example.net');
      await form.getByRole('combobox', { name: 'Type' }).selectOption('TXT');
      await form.getByRole('textbox', { name: 'Value' }).fill('did=did:plc:example');
      await form.getByRole('button', { name: 'Preview' }).click();
      await expect(
        page
          .getByRole('dialog')
          .getByRole('heading', { name: 'Add TXT _atproto.example.net on cloudflare' }),
      ).toBeVisible();
    });

    await captureStep(page, story, 'record-plan');
  });
});
