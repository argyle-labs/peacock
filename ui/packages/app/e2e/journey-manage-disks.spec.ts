import { expect, test } from '@playwright/test';
import { expectRemediations, setPrivacy } from './journeys/attention';
import { captureStep } from './journeys/capture';
import { mockOrca, now, operator } from './journeys/mock';

const story = 'storage/manage-disks';
const byId = '/dev/disk/by-id/nvme-Samsung_990_PRO_2TB_S7HENJ0W200417';

test.describe('Manage disks', () => {
  test('As an operator, I want every disk on Unraid, Proxmox and Linux in one list, with health, role and what uses it, and guarded actions, so that I can look after disks without a vendor UI and never erase one by accident.', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/storage/disks');

    await test.step('criterion 1: disks grouped by system with a headline, health and remediation', async () => {
      await expect(page.getByText('14 disks · 1 needs attention')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'willow' })).toBeVisible();
      await expect(page.getByText('Array disk 4 · 8 pending sectors, rising')).toBeVisible();
      await expectRemediations(page);
    });

    await captureStep(page, story, 'inventory');

    await test.step('criteria 2 and 3: details and server-held actions', async () => {
      await page
        .getByRole('navigation', { name: 'Scope' })
        .getByRole('link', { name: 'frigg' })
        .click();
      await expect(page.getByRole('heading', { name: 'Disks on frigg' })).toBeVisible();
      await page.getByRole('button', { name: 'Details for frigg nvme0n1' }).click();
      await expect(page.getByText('Format: It holds ZFS rpool')).toBeVisible();
      await page.getByRole('button', { name: 'Details for frigg nvme1n1' }).click();
      await expect(page.getByText('Short test passed 2 days ago').last()).toBeVisible();
    });

    await captureStep(page, story, 'detail');

    await test.step('criterion 4: a destructive plan names the stable device path to type', async () => {
      await page.getByRole('button', { name: 'Format frigg nvme1n1' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText('destructive')).toBeVisible();
      await expect(
        dialog.getByText('Permanent: the erased data cannot be recovered.'),
      ).toBeVisible();
      await expect(dialog.getByText(byId)).toBeVisible();
      await expect(dialog.getByText('Expires in 10 min')).toBeVisible();
    });

    await captureStep(page, story, 'format-plan');

    await test.step('criterion 5: a wrong phrase is refused by the server', async () => {
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('textbox').fill('nvme1n1');
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await expect(dialog.getByRole('alert')).toHaveText(
        'The typed phrase does not match the one shown above.',
      );
    });

    await captureStep(page, story, 'mismatch');

    await test.step('criterion 6: the right phrase runs once and shows the result', async () => {
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('textbox').fill(byId);
      await dialog.getByRole('button', { name: 'Confirm' }).click();
      await expect(
        dialog.getByText('Formatted nvme1n1 on frigg as ext4 and added storage scratch'),
      ).toBeVisible();
      await expect(dialog.getByText(/Audit record [0-9a-f-]{36}/)).toBeVisible();
    });

    await captureStep(page, story, 'formatted');
  });

  test('A plan left open past its expiry cannot be confirmed and previews again', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/storage/disks?system=0193a6f0-0000-7000-8000-000000000001');
    await page.getByRole('button', { name: 'Details for frigg nvme1n1' }).click();
    await page.getByRole('button', { name: 'Format frigg nvme1n1' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Expires in 10 min')).toBeVisible();
    await page.clock.setFixedTime(new Date(now.getTime() + 11 * 60_000));
    await expect(dialog.getByRole('alert')).toHaveText(
      'This plan expired before it was confirmed.',
    );
    await expect(dialog.getByRole('button', { name: 'Confirm' })).toHaveCount(0);
    await page.clock.setFixedTime(now);
    await dialog.getByRole('button', { name: 'Preview again' }).click();
    await expect(dialog.getByText('Expires in 10 min')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Confirm' })).toBeVisible();
  });

  test('Privacy mode masks the plan: names alias, the device path and serial hide their shape', async ({
    page,
  }) => {
    await mockOrca(page, { user: operator });
    await page.goto('/storage/disks?system=0193a6f0-0000-7000-8000-000000000001');
    await setPrivacy(page, true);
    await expect(page.getByRole('heading', { name: /^Disks on node-\d+$/ })).toBeVisible();
    await page.getByRole('button', { name: /^Details for node-\d+ nvme1n1$/ }).click();
    await expect(page.getByText('S7HENJ0W200417')).toHaveCount(0);
    await page.getByRole('button', { name: /^Format node-\d+ nvme1n1$/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(
      dialog.getByRole('heading', { name: /^Format nvme1n1 on node-\d+$/ }),
    ).toBeVisible();
    await expect(dialog.getByText(byId)).toHaveCount(0);
    await expect(dialog.getByText('frigg')).toHaveCount(0);
    await expect(dialog.getByText('••••••').first()).toBeVisible();
  });
});
