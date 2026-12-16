import type { Page } from '@playwright/test';
import { now, orcaHandlers, type OrcaStub, type Session } from './fixtures';

export { fleet, fleetHealth, now, operator, operatorPassword, type Session } from './fixtures';

export async function stubOrca(page: Page, session: Session, routes: OrcaStub = {}) {
  await page.clock.setFixedTime(now);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const all = { ...orcaHandlers(session), ...routes };
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const handler = all[path];
    if (!handler) {
      await route.fulfill({ status: 404, json: { error: `no journey mock for ${path}` } });
      return;
    }
    const { status = 200, json } = handler(route.request().postDataJSON());
    await route.fulfill({ status, json });
  });
}
