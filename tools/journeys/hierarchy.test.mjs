import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';
import { toStructure } from './hierarchy.mjs';

// Real `maestro hierarchy` dumps (Maestro 2.12.1) of orca-ios on an iPhone 17
// Pro simulator and orca-android on the orca-android AVD at 1179x2556, both
// against `npm run journeys:mock-server`.
const dump = name =>
  JSON.parse(readFileSync(join(import.meta.dirname, 'fixtures', `maestro-${name}.json`), 'utf8'));
const read = structure => structure.map(({ role, text }) => `${role} ${text}`);

it('converts a real iOS dump, dropping the keyboard, status bar, scroll bars and typed text', () => {
  const structure = toStructure(dump('ios-wrong-password'));
  assert.deepEqual(read(structure), [
    'text Sign In',
    'textbox https://orca.example.com',
    'text The address of your orca.',
    'textbox Username',
    'textbox Password',
    'text invalid username or password',
    'text Warning',
    'text Sign In',
  ]);
  assert.deepEqual(structure[3], {
    role: 'textbox',
    text: 'Username',
    x: 31,
    y: 274,
    width: 328,
    height: 21,
  });
});

it('emits each text of a real iOS row, not the row label that joins them', () => {
  const texts = read(toStructure(dump('ios-roster')));
  assert.deepEqual(texts.slice(0, 5), [
    'text Sign Out',
    'text Systems',
    'text node-1',
    'text unknown',
    'text 0.2.6-rc.3',
  ]);
  assert.equal(texts.length, 15);
});

it('converts a real Android dump: field labels, a labelled button, no system UI', () => {
  assert.deepEqual(read(toStructure(dump('android-wrong-password'))), [
    'text Sign In',
    'textbox Server',
    'text The address of your orca.',
    'textbox Username',
    'textbox Password',
    'text invalid username or password',
    'button Sign In',
  ]);
});

it('scales a real Android dump from its window width', () => {
  const [signOut] = toStructure(dump('android-roster'));
  assert.deepEqual(signOut, {
    role: 'button',
    text: 'Sign Out',
    x: 308,
    y: 56,
    width: 78,
    height: 48,
  });
});

const node = (attributes, children = []) => ({ attributes, children });

it('emits a clickable row with several texts as separate items', () => {
  const root = node({}, [
    node({ bounds: '[0,0][390,844]' }, [
      node({ class: 'android.view.View', clickable: 'true', bounds: '[0,100][390,160]' }, [
        node({ class: 'android.widget.TextView', text: 'node-2', bounds: '[16,110][60,130]' }),
        node({ class: 'android.widget.TextView', text: 'up', bounds: '[340,110][370,130]' }),
      ]),
    ]),
  ]);
  assert.deepEqual(read(toStructure(root)), ['text node-2', 'text up']);
});

it('maps a ToggleButton to a switch', () => {
  const root = node({}, [
    node({ bounds: '[0,0][390,844]' }, [
      node({ class: 'android.widget.ToggleButton', text: 'Dark mode', bounds: '[0,100][390,140]' }),
    ]),
  ]);
  assert.deepEqual(read(toStructure(root)), ['switch Dark mode']);
});
