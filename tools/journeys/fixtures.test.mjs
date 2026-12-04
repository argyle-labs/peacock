import { strict as assert } from 'node:assert';
import { it } from 'node:test';
import { fleetAt, orcaHandlers } from '../../ui/packages/app/e2e/journeys/fixtures.ts';

it('serves last seen relative to the clock it is given', () => {
  const at = new Date('2030-01-01T00:00:00Z');
  const { json } = orcaHandlers({ user: null }, () => at)['/api/v1/system.list']();
  assert.equal(json.stale[0].last_seen_at, at.getTime() / 1000 - 3 * 3600);
  assert.deepEqual(json, fleetAt(at));
});
