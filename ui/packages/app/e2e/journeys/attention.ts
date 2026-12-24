import { expect, type Page } from '@playwright/test';

export async function expectRemediations(page: Page) {
  const items = page.getByRole('list', { name: 'Needs attention' }).getByRole('listitem');
  const count = await items.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i += 1) {
    const action = items.nth(i).getByRole('button').first();
    await expect(action).toBeEnabled();
    await action.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('form', { name: 'Plan' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
  }
}

export async function setPrivacy(page: Page, on: boolean) {
  await page.getByRole('button', { name: /operator|user 1/ }).click();
  await page.getByRole('menuitemcheckbox', { name: `Privacy mode: ${on ? 'off' : 'on'}` }).click();
}
