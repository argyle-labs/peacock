import type { Page } from '@playwright/test';
import { now, orcaHandlers, type OrcaMock, type Session } from './fixtures';

export {
  fleet,
  fleetHealth,
  now,
  operator,
  operatorPassword,
  thorId,
  viewer,
  type Session,
} from './fixtures';

// Answers the generated client's paths from the shared journey fixtures, so a
// journey renders the real screens without a live orca. Unknown paths fail
// loudly.
export async function mockOrca(page: Page, session: Session, routes: OrcaMock = {}) {
  await page.clock.setFixedTime(now);
  const all = { ...orcaHandlers(session), ...routes };
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const handler = all[path];
    if (!handler) {
      await route.fulfill({ status: 404, json: { error: `no journey mock for ${path}` } });
      return;
    }
    const { status = 200, json } = handler(route.request().postDataJSON(), url.searchParams);
    await route.fulfill({ status, json });
  });
}
