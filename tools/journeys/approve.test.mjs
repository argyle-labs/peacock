import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { it } from 'node:test';
import { approvalCopies } from './approve.mjs';

it('copies each required platform from whichever captures root holds it', () => {
  const web = mkdtempSync(join(tmpdir(), 'web-'));
  const ios = mkdtempSync(join(tmpdir(), 'ios-'));
  for (const [root, platform] of [
    [web, 'web-phone'],
    [ios, 'ios'],
  ]) {
    mkdirSync(join(root, platform, 'accounts/sign-in'), { recursive: true });
    writeFileSync(join(root, platform, 'accounts/sign-in/empty.png'), '');
  }
  const copies = approvalCopies({
    story: 'accounts/sign-in',
    steps: ['empty'],
    required: ['web-phone', 'ios'],
    roots: [web, ios],
    destRoot: '/d',
  });
  assert.deepEqual(copies, [
    {
      platform: 'web-phone',
      step: 'empty',
      from: join(web, 'web-phone/accounts/sign-in/empty.png'),
      to: '/d/web-phone/accounts/sign-in/empty.png',
    },
    {
      platform: 'ios',
      step: 'empty',
      from: join(ios, 'ios/accounts/sign-in/empty.png'),
      to: '/d/ios/accounts/sign-in/empty.png',
    },
  ]);
});
