import { strict as assert } from 'node:assert';
import { it } from 'node:test';
import { fleetAt, orcaHandlers } from '../../ui/packages/app/e2e/journeys/fixtures.ts';

it('serves last seen relative to the clock it is given', () => {
  const at = new Date('2030-01-01T00:00:00Z');
  const { json } = orcaHandlers({ user: null }, () => at)['/v1/systems']();
  assert.equal(json.items[3].last_seen_at, '2029-12-31T21:00:00.000Z');
  assert.deepEqual(json, fleetAt(at));
});
