import { strict as assert } from 'node:assert';
import { it } from 'node:test';
import { optionValue } from './captures.mjs';

it('reads the value after an option', () => {
  assert.equal(optionValue(['dump.json', '--out', 'step.json'], 'out'), 'step.json');
});

it('refuses an option whose value is missing or another flag', () => {
  assert.equal(optionValue(['dump.json', '--out'], 'out'), undefined);
  assert.equal(optionValue(['--out', '--captures', 'x'], 'out'), undefined);
  assert.equal(optionValue(['dump.json'], 'out'), undefined);
});
