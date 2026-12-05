import { strict as assert } from 'node:assert';
import { it } from 'node:test';
import { build, escape } from './site.mjs';
import { changedShots, render } from './shots-diff.mjs';
import { repoRoot } from '../story/story.mjs';

it('builds a page per story plus milestone and category indexes', () => {
  const { files, images } = build({ root: repoRoot });
  assert.match(files.get('index.html'), /href="\/storybook\/"/);
  assert.ok(files.has('milestones.html'));
  assert.match(files.get('index.html'), /href="\/docs"/);
  assert.ok(![...files.keys()].some(file => file.startsWith('api/')));
  assert.ok(files.has('categories.html'));
  const signIn = files.get('stories/accounts/sign-in.html');
  assert.match(signIn, /<h3 id="empty">empty<\/h3>/);
  assert.match(signIn, /not built/);
  assert.match(signIn, /boards\/SignIn\.dc\.html/);
  assert.ok(images.some(([, target]) => target === 'shots/web-phone/accounts/sign-in/empty.png'));
});

it('lists only changed screenshots as before and after linked to the story step', () => {
  const changes = changedShots(
    'M\tdocs/screenshots/ios/accounts/sign-in/empty.png\nA\tdocs/screenshots/web-phone/systems/see-systems/roster.png\nM\tREADME.md\n',
  );
  assert.equal(changes.length, 2);
  const text = render(changes, { raw: 'R', docs: 'D', base: 'b', head: 'h' });
  assert.match(text, /\[accounts\/sign-in · empty\]\(D\/stories\/accounts\/sign-in\.html#empty\) \| ios \| !\[\]\(R\/b\/docs/);
  assert.match(text, /\| web-phone \| new \| !\[\]\(R\/h\//);
  assert.equal(render([], { raw: 'R', docs: 'D', base: 'b', head: 'h' }), 'No journey screenshots changed.\n');
});

it('keeps every page free of inline style and script for orca\'s CSP', () => {
  const { files } = build({ root: repoRoot });
  assert.match(files.get('style.css'), /body\{/);
  assert.match(files.get('stories/accounts/sign-in.html'), /<link rel="stylesheet" href="\.\.\/\.\.\/style\.css">/);
  for (const [file, text] of files) {
    if (!file.endsWith('.html')) continue;
    assert.doesNotMatch(text, /<style|\sstyle=|<script|\son[a-z]+=|javascript:/i, file);
  }
});

it('splits renames into a removal and an addition and treats copies as additions', () => {
  const changes = changedShots(
    'R087\tdocs/screenshots/ios/accounts/sign-in/empty.png\tdocs/screenshots/ios/accounts/sign-in/blank.png\n' +
      'C100\tdocs/screenshots/ios/accounts/sign-in/empty.png\tdocs/screenshots/macos/accounts/sign-in/empty.png\n',
  );
  assert.deepEqual(
    changes.map(({ status, platform, step }) => [status, platform, step]),
    [
      ['D', 'ios', 'empty'],
      ['A', 'ios', 'blank'],
      ['A', 'macos', 'empty'],
    ],
  );
});

it('escapes quotes and markup in generated attributes and text', () => {
  assert.equal(escape(`<a href="x" title='y'>&`), '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;');
});
