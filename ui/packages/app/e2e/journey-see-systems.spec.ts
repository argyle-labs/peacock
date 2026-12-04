import { expect, test } from '@playwright/test';
import { captureStep } from './journeys/capture';
import { fleet, fleetHealth, mockOrca, operator } from './journeys/mock';
import { notAsserted } from './journeys/steps';

const story = 'systems/see-systems';
const missing = 'orca does not offer it yet (see Missing in orca)';

test.describe('See every system', () => {
  test('As an operator, I want to see every member, managed system and service in one tree, with its state, version, disk pressure and alerts so that I know at a glance what needs attention across the fleet.', async ({
    page,
  }) => {
    await mockOrca(
      page,
      { user: operator },
      {
        '/api/v1/system.list': () => ({ json: fleet }),
        '/api/v1/system.health': () => ({ json: fleetHealth }),
      },
    );
    await page.goto('/systems');
    const row = (name: string) => page.getByRole('row').filter({ hasText: name });

    await test.step('criterion 1: every system the operator can see has a row', async () => {
      for (const name of ['frigg', 'thor', 'loki', 'freyr']) await expect(row(name)).toBeVisible();
      notAsserted(1, `row kind and the workstation badge: ${missing}`);
    });

    await test.step('criteria 2 and 3: one nested tree with saved views', async () => {
      notAsserted(2, missing);
      notAsserted(3, missing);
    });

    await test.step('criteria 4 to 6: each row shows one state and stale rows are never up', async () => {
      await expect(row('frigg')).toContainText('up');
      await expect(row('loki')).toContainText('unreachable');
      await expect(row('freyr')).not.toContainText(/\bup\b/);
      notAsserted(4, `the client still derives state; ${missing}`);
      notAsserted(5, missing);
      notAsserted(6, `last seen is a tooltip, not shown; ${missing}`);
    });

    await test.step('criterion 7: each row shows its orca version', async () => {
      await expect(row('thor')).toContainText('0.2.5');
      await expect(row('frigg')).toContainText('0.2.6-rc.3');
      notAsserted(7, 'the update-available badge is not rendered');
    });

    await test.step('criteria 8 to 14: disk pressure, alerts, filters, grants, failover, push', async () => {
      for (const criterion of [8, 9, 10, 11, 12, 13, 14]) notAsserted(criterion, missing);
    });

    await test.step('criterion 15: selecting a row opens the system', async () => {
      notAsserted(15, 'system detail is its own story (systems/open-a-system)');
    });

    await captureStep(page, story, 'roster');
  });
});
