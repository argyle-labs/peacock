import { strict as assert } from 'node:assert';
import { it } from 'node:test';
import { toStructure } from './hierarchy.mjs';

const node = (attributes, children = [], extra = {}) => ({ attributes, children, ...extra });

it('converts a Maestro Android hierarchy to canvas-point structure', () => {
  const root = node({ bounds: '[0,0][1080,2340]' }, [
    node({
      class: 'android.widget.TextView',
      text: 'Sign in to orca',
      bounds: '[60,400][1020,480]',
    }),
    node({ class: 'android.widget.EditText', hintText: 'Username', bounds: '[60,500][1020,600]' }),
    node(
      { bounds: '[60,700][1020,800]' },
      [node({ text: 'Sign in', bounds: '[400,720][680,780]' })],
      { clickable: true },
    ),
  ]);
  assert.deepEqual(toStructure(root), [
    { role: 'text', text: 'Sign in to orca', x: 22, y: 144, width: 347, height: 29 },
    { role: 'textbox', text: 'Username', x: 22, y: 181, width: 347, height: 36 },
    { role: 'button', text: 'Sign in', x: 22, y: 253, width: 347, height: 36 },
  ]);
});

it('converts a Maestro iOS hierarchy and skips hidden nodes', () => {
  const root = node({ bounds: '[0,0][390,844]' }, [
    node({ elementType: 'Button', accessibilityText: 'Sign In', bounds: '[32,367][358,397]' }),
    node({ text: 'offscreen', bounds: '[0,0][0,0]' }),
  ]);
  assert.deepEqual(toStructure(root), [
    { role: 'button', text: 'Sign In', x: 32, y: 367, width: 326, height: 30 },
  ]);
});
