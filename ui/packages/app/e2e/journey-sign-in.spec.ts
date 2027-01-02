import { expect, test } from '@playwright/test';
import { captureStep } from './journeys/capture';
import { mockOrca, operator, operatorPassword, type Session } from './journeys/mock';

const story = 'accounts/sign-in';

test.describe('Sign in', () => {
  test('As an operator, I want to sign in with my username and password so that I can act on the fleet as myself.', async ({
    page,
  }) => {
    const session: Session = { user: null };
    await mockOrca(page, session);
    const username = page.getByLabel('Username');
    const password = page.getByLabel('Password');
    const signIn = page.getByRole('button', { name: 'Sign in' });

    await test.step('criterion 1: signed out, the client shows the sign-in screen', async () => {
      await page.goto('/');
      await expect(page).toHaveURL(/\/signin$/);
      await expect(page.getByRole('heading', { name: 'Sign in to orca' })).toBeVisible();
      await expect(username).toBeVisible();
      await expect(password).toBeVisible();
      await expect(signIn).toBeVisible();
      await captureStep(page, story, 'empty');
    });

    await test.step('criterion 2: a wrong password shows the server error and stays signed out', async () => {
      await username.fill(operator.username);
      await password.fill('wrong password');
      await signIn.click();
      await expect(page.getByRole('alert')).toHaveText('invalid username or password');
      await expect(page).toHaveURL(/\/signin$/);
      expect(session.user).toBeNull();
      await captureStep(page, story, 'wrong-password');
    });

    await test.step('criterion 4: the sign-in screen links to creating an account', async () => {
      await expect(page.getByRole('link', { name: 'Create one' })).toHaveAttribute(
        'href',
        '/signup',
      );
    });

    await test.step('criterion 3: the right password lands signed in on the home screen', async () => {
      await password.fill(operatorPassword);
      await signIn.click();
      await expect(page).toHaveURL(/\/systems$/);
      await expect(
        page.getByRole('banner').getByRole('button', { name: operator.username }),
      ).toBeVisible();
      await captureStep(page, story, 'signed-in');
    });
  });
});
