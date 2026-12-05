import { strict as assert } from 'node:assert';
import { it } from 'node:test';
import { collect, orderingWarnings, parseScope, problems, render } from './scope.mjs';

const story = (title, scope) =>
  `# ${title}\n\nAs an operator, I want x so that y.\n\nPlatforms: web · Starts: signed in\n${scope ? `\n${scope}\n` : ''}`;

const files = {
  'docs/stories/a/first.md': story('First', 'Scope: mvp · proposed · Needed to start.'),
  'docs/stories/a/second.md': story('Second', 'Scope: 1.0 · decided · Power tool.'),
};
const coverage = {
  'a/first': { status: 'in-progress', web: { state: 'pending' }, ios: { state: 'pending' } },
  'a/second': { status: 'in-progress', web: { state: 'spec' }, ios: { state: 'pending' } },
};
const screens = collect({
  stories: ['a/first', 'a/second'],
  read: file => files[file],
  coverage,
  steps: {},
  exists: () => false,
});

it('reads the tier, status and rationale', () => {
  assert.deepEqual(parseScope(files['docs/stories/a/first.md']), {
    tier: 'mvp',
    status: 'proposed',
    rationale: 'Needed to start.',
  });
});

it('fails a story with no scope or an unknown tier', () => {
  const missing = collect({
    stories: ['a/none', 'a/bad'],
    read: file =>
      file.endsWith('none.md') ? story('None') : story('Bad', 'Scope: someday · maybe · x'),
    coverage: {},
    steps: {},
    exists: () => false,
  });
  assert.equal(problems(missing).length, 3);
  assert.deepEqual(problems(screens), []);
});

it('warns when a later tier is built before an earlier one on a platform', () => {
  assert.deepEqual(orderingWarnings(screens), [
    'a/second: 1.0 built on Web before an earlier tier is complete there',
  ]);
});

it('renders each milestone with exit criteria and progress', () => {
  const text = render(screens);
  assert.match(text, /## MVP \(`mvp`\)/);
  assert.match(text, /Captured: 0\/1 Web, 0\/1 iOS, 0\/1 Android, 0\/1 macOS\./);
  assert.match(text, /\| \[Second\]\(stories\/a\/second\.md\) \| Power tool\. \| decided \| built \| pending \| pending \| pending \|/);
});
