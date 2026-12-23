import { expect, test, type Page } from '@playwright/test';
import { captureStep } from './journeys/capture';
import { mockOrca, operator, thorId, viewer, type Session } from './journeys/mock';
import { notAsserted } from './journeys/steps';

const story = 'control/control-everything';

async function verbCount(page: Page): Promise<number> {
  const status = page.getByRole('status').filter({ hasText: /verbs?$/ });
  await expect(status).toBeVisible();
  return Number(/\d+/.exec(await status.innerText())?.[0]);
}

test.describe('Control everything', () => {
  test('As an operator, I want to run any orca verb from peacock, from a list of every verb, from the command palette or from the page of the thing it acts on, so that everything orca can do is reachable from the UI.', async ({
    page,
  }) => {
    const session: Session = { user: operator };
    const wakes: string[] = [];
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname === '/api/v1/system.power.wake') wakes.push(url.search);
    });
    await mockOrca(page, session);

    let adminCount = 0;
    await test.step('criterion 1: Control lists every verb the role runs, grouped and searchable', async () => {
      await page.goto('/control');
      adminCount = await verbCount(page);
      await expect(page.getByRole('link', { name: /^system\.power\.wake/ })).toBeVisible();
      await expect(page.getByText('System', { exact: true }).first()).toBeVisible();
      await captureStep(page, story, 'catalog');
      await page.getByLabel('Search verbs').fill('wake');
      await expect(page.getByRole('link', { name: /^system\.power\.wake/ })).toBeVisible();
      await expect(page.getByRole('link', { name: /^system\.list/ })).toHaveCount(0);
    });

    await test.step('criterion 2: a viewer sees fewer verbs than an admin', async () => {
      session.user = viewer;
      await page.goto('/control');
      await expect.poll(() => verbCount(page)).toBeLessThan(adminCount);
      await expect(page.getByRole('link', { name: /^system\.list/ })).toBeVisible();
      await expect(page.getByRole('link', { name: /^system\.power\.wake/ })).toHaveCount(0);
      await captureStep(page, story, 'catalog-viewer');
      session.user = operator;
    });

    await test.step('criterion 3: ⌘K finds a verb and opens it', async () => {
      await page.goto('/systems');
      await expect(page.getByRole('row').filter({ hasText: 'thor' })).toBeVisible();
      await page.keyboard.press('ControlOrMeta+k');
      await page.getByPlaceholder('Search pages and verbs…').fill('wake');
      const result = page.getByRole('button', { name: /system\.power\.wake/ });
      await expect(result).toBeVisible();
      await captureStep(page, story, 'palette');
      await result.click();
      await expect(page).toHaveURL(/\/control\/system\.power\.wake$/);
      await expect(page.getByRole('heading', { name: 'system.power.wake' })).toBeVisible();
    });

    await test.step("criterion 4: a system's Control page lists its verbs with its id", async () => {
      await page.goto('/systems');
      await page.getByRole('link', { name: 'Control thor' }).click();
      await expect(page.getByRole('heading', { name: 'Everything you can do here' })).toBeVisible();
      await expect(page.getByText('System · thor')).toBeVisible();
      await expect(page.getByRole('link', { name: /^system\.power\.wake/ })).toBeVisible();
      await expect(page.getByRole('link', { name: /^account\.create/ })).toHaveCount(0);
      await captureStep(page, story, 'system-verbs');
    });

    await test.step('criterion 5: the verb form comes from its schema, with the id filled in', async () => {
      await page.getByRole('link', { name: /^system\.power\.wake/ }).click();
      await expect(page.getByRole('heading', { name: 'system.power.wake' })).toBeVisible();
      await expect(page.locator('#field-id')).toHaveValue(thorId);
      notAsserted(5, 'selects, secret pickers and nested editors are covered by unit tests');
      await captureStep(page, story, 'verb-form');
    });

    await test.step('criteria 6 and 7: a dry run shows the plan and nothing changes until confirmed', async () => {
      await page.getByRole('button', { name: 'Preview' }).click();
      const plan = page.getByRole('dialog');
      await expect(plan.getByText('Wake thor with a Wake-on-LAN packet')).toBeVisible();
      await expect(plan.getByRole('button', { name: 'Confirm' })).toBeEnabled();
      expect(wakes).toEqual(['?dryRun=true']);
      notAsserted(
        7,
        'no verb in the spec declares x-orca-risk, so typed confirmation is unit-tested',
      );
      await captureStep(page, story, 'plan');
    });

    await test.step('criterion 8: confirming applies the verb and shows the result', async () => {
      await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click();
      await expect(
        page.getByRole('status').filter({ hasText: 'Applied system.power.wake' }),
      ).toBeVisible();
      expect(wakes).toEqual(['?dryRun=true', '']);
      await captureStep(page, story, 'applied');
    });

    await test.step('criterion 9: a server validation error sits next to its field', () => {
      notAsserted(9, 'covered by the verb flow unit test');
    });
  });
});
