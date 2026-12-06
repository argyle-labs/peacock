import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, it } from 'node:test';
import {
  check,
  checkHistory,
  history,
  chromeKey,
  historyProblems,
  manifestProblems,
  parseDifferences,
  parsePlatforms,
  parseScope,
  previousReleaseTag,
  stepProblems,
  storyGaps,
} from './check.mjs';

const cleanup = [];
after(() => {
  for (const dir of cleanup) rmSync(dir, { recursive: true, force: true });
});

const manifest = {
  pattern: 1,
  platform: 'web',
  label: 'Web',
  repo: 'argyle-labs/peacock',
  inputs: 'v0.1.0',
  themes: ['light', 'dark'],
  viewports: ['desktop', 'mobile'],
  designViewports: ['mobile'],
  heights: { desktop: 180, mobile: 240 },
  primaryViewport: 'mobile',
  done: [],
  journeys: {},
};

const storyText = (tier = 'mvp', platforms = 'web, iOS, Android, macOS, TUI') => `# Sign in

As an operator, I want to sign in so that I can act as myself.

Platforms: ${platforms} · Starts: signed out, has an account

Scope: ${tier} · decided · Every client starts here.
`;

const allFiles = (story, steps, { themes = manifest.themes, viewports = manifest.viewports } = {}) =>
  new Set(
    steps.flatMap(step => [
      `docs/wireframes/${story}/${step}.txt`,
      `docs/wireframes/${story}/${step}.svg`,
      `docs/journeys/${story}/implementation/${step}.light.mobile.json`,
      ...themes.flatMap(theme => [
        `docs/journeys/${story}/design/_story.${theme}.mobile.png`,
        ...viewports.map(viewport => `docs/journeys/${story}/implementation/${step}.${theme}.${viewport}.png`),
      ]),
    ]),
  );

const gapsOf = (files, overrides = {}) =>
  storyGaps({
    story: 'accounts/sign-in',
    tier: 'mvp',
    steps: ['empty'],
    manifest,
    exists: file => files.has(file),
    readJson: () => [{ role: 'button', text: 'Sign in' }],
    gates: { wireframes: 'fail' },
    content: { must: { empty: ['Sign in'] } },
    ...overrides,
  });

it('parses Platforms case-insensitively and ignores the Starts suffix', () => {
  assert.deepEqual(parsePlatforms(storyText()), {
    platforms: ['web', 'ios', 'android', 'macos', 'tui'],
    errors: [],
  });
  assert.deepEqual(parsePlatforms(storyText('mvp', 'Web, Windows')).errors, ['unknown platform "windows"']);
  assert.deepEqual(parsePlatforms('# x').errors, ['no Platforms: line']);
});

it('parses Scope into tier, status and rationale and rejects unknown values', () => {
  assert.deepEqual(parseScope(storyText('post-mvp')), {
    tier: 'post-mvp',
    status: 'decided',
    rationale: 'Every client starts here.',
    errors: [],
  });
  assert.equal(parseScope(storyText('someday')).errors.length, 1);
  assert.deepEqual(parseScope('# x').errors, ['no Scope: line']);
});

it('reads platform differences and not-built entries', () => {
  const markdown = `${storyText()}
## Platform differences

- iOS · confirm: a sheet instead of a drawer.
- TUI · not built: no image preview.

## Next
- web · x: ignored
`;
  assert.deepEqual(parseDifferences(markdown), [
    { platform: 'ios', step: 'confirm', notBuilt: false, text: 'a sheet instead of a drawer.' },
    { platform: 'tui', step: undefined, notBuilt: true, text: 'no image preview.' },
  ]);
});

it('rejects the reserved _story step and badly named steps', () => {
  assert.deepEqual(stepProblems({ 'a/b': { steps: ['ok-1', '_story', 'Bad Step'] } }), [
    'a/b: step "_story" is reserved for story-wide designs',
    'a/b: step "Bad Step" must match /^[a-z0-9-]+$/',
  ]);
});

it('accepts a valid manifest and defaults contentTheme to light', () => {
  assert.deepEqual(manifestProblems(manifest, ['accounts/sign-in']), []);
});

it('requires contentTheme among themes and primaryViewport among viewports', () => {
  assert.deepEqual(manifestProblems({ ...manifest, contentTheme: 'sepia', primaryViewport: 'watch' }, []), [
    'primaryViewport "watch" is not one of viewports',
    'contentTheme "sepia" is not one of themes',
  ]);
});

it('validates the platform, names, design viewports, heights, done and journeys', () => {
  const problems = manifestProblems(
    {
      ...manifest,
      platform: 'windows',
      themes: ['Light'],
      designViewports: ['tablet'],
      heights: { desktop: 0 },
      done: ['gone/story'],
      journeys: { 'gone/story': 'x.spec.ts' },
    },
    ['accounts/sign-in'],
  );
  assert.ok(problems.includes('platform "windows" is not one of web, ios, android, macos, tui'));
  assert.ok(problems.includes('themes "Light" must match /^[a-z0-9-]+$/'));
  assert.ok(problems.includes('designViewports "tablet" is not one of viewports'));
  assert.ok(problems.includes('heights.desktop must be a positive integer'));
  assert.ok(problems.includes('heights.mobile must be a positive integer'));
  assert.ok(problems.includes('done "gone/story" is not a story'));
  assert.ok(problems.includes('journeys "gone/story" is not a story'));
});

it('keys chrome by platform, or platform.viewport when there are several', () => {
  assert.equal(chromeKey(manifest), 'web.mobile');
  assert.equal(chromeKey({ platform: 'ios', viewports: ['phone'] }), 'ios');
});

it('passes a story with every stage and variant present', () => {
  assert.deepEqual(gapsOf(allFiles('accounts/sign-in', ['empty'])), { errors: [], warnings: [] });
});

it('fails an mvp story missing a design or implementation variant', () => {
  const files = allFiles('accounts/sign-in', ['empty']);
  files.delete('docs/journeys/accounts/sign-in/design/_story.dark.mobile.png');
  files.delete('docs/journeys/accounts/sign-in/implementation/empty.dark.desktop.png');
  assert.deepEqual(gapsOf(files).errors, [
    'accounts/sign-in: empty: no dark mobile design',
    'accounts/sign-in: empty: no dark desktop implementation',
  ]);
});

it('warns instead of failing for later tiers', () => {
  const files = allFiles('accounts/sign-in', ['empty']);
  files.delete('docs/journeys/accounts/sign-in/implementation/empty.dark.desktop.png');
  for (const tier of ['post-mvp', '1.0', 'later'])
    assert.deepEqual(gapsOf(files, { tier }), {
      errors: [],
      warnings: ['accounts/sign-in: empty: no dark desktop implementation'],
    });
});

it('fails a done story missing any implementation variant at every tier', () => {
  const files = allFiles('accounts/sign-in', ['empty']);
  files.delete('docs/journeys/accounts/sign-in/implementation/empty.light.desktop.png');
  const result = gapsOf(files, { tier: 'later', manifest: { ...manifest, done: ['accounts/sign-in'] } });
  assert.deepEqual(result.errors, ['accounts/sign-in: empty: no light desktop implementation']);
});

it('uses a step design before the _story fallback, per theme', () => {
  const files = allFiles('accounts/sign-in', ['empty']);
  files.delete('docs/journeys/accounts/sign-in/design/_story.light.mobile.png');
  assert.deepEqual(gapsOf(files).errors, ['accounts/sign-in: empty: no light mobile design']);
  files.add('docs/journeys/accounts/sign-in/design/empty.light.mobile.png');
  assert.deepEqual(gapsOf(files).errors, []);
});

it('warns on a missing wireframe until the wireframes gate fails it for mvp', () => {
  const files = allFiles('accounts/sign-in', ['empty']);
  files.delete('docs/wireframes/accounts/sign-in/empty.svg');
  assert.deepEqual(gapsOf(files, { gates: {} }), {
    errors: [],
    warnings: ['accounts/sign-in: empty: no wireframe'],
  });
  assert.deepEqual(gapsOf(files).errors, ['accounts/sign-in: empty: no wireframe']);
});

it('fails missing required content in the content variant, read from contentTheme', () => {
  const files = allFiles('accounts/sign-in', ['empty']);
  const read = [];
  const result = gapsOf(files, {
    readJson: file => {
      read.push(file);
      return [{ role: 'text', text: 'Welcome' }];
    },
  });
  assert.deepEqual(read, ['docs/journeys/accounts/sign-in/implementation/empty.light.mobile.json']);
  assert.deepEqual(result.errors, ['accounts/sign-in: empty: required content missing: Sign in']);
  files.delete('docs/journeys/accounts/sign-in/implementation/empty.light.mobile.json');
  assert.deepEqual(gapsOf(files).errors, ['accounts/sign-in: empty: no content structure']);
});

it('fails a platform removed from Platforms without a not-built entry', () => {
  const before = new Map([['a/b', ['web', 'ios']]]);
  const after = differences =>
    new Map([['a/b', { platforms: ['web'], differences }]]);
  assert.deepEqual(historyProblems({ before, after: after([]) }), [
    'a/b: ios removed from Platforms without a "ios · not built: <reason>" entry',
  ]);
  assert.deepEqual(
    historyProblems({ before, after: after([{ platform: 'ios', notBuilt: true, text: 'no camera' }]) }),
    [],
  );
});

it('fails a deleted or renamed story unless it is retired', () => {
  const before = new Map([['a/b', ['web']]]);
  const after = new Map([['a/c', { platforms: ['web'], differences: [] }]]);
  assert.deepEqual(historyProblems({ before, after }), [
    'a/b: deleted or renamed without an entry in journeys/retired.json',
  ]);
  assert.deepEqual(historyProblems({ before, after, retired: { 'a/b': 'renamed to a/c' } }), []);
});

function repoFixture({ tier = 'mvp', retired } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'pattern-'));
  cleanup.push(root);
  const put = (file, text) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  };
  put('docs/stories/accounts/sign-in.md', storyText(tier));
  put('docs/stories/accounts/gone.md', storyText(tier));
  put('journeys/steps.json', JSON.stringify({ 'accounts/sign-in': { steps: ['empty'] }, 'accounts/gone': { steps: ['x'] } }));
  if (retired) put('journeys/retired.json', JSON.stringify(retired));
  return { root, put };
}

it('reports a repo with no platform manifest', () => {
  const { root } = repoFixture();
  assert.deepEqual(check({ inputs: root, repo: root }).errors, ['docs/journeys/platform.json is missing']);
});

it('checks a whole repo, skipping retired stories', () => {
  const { root, put } = repoFixture({ tier: 'post-mvp', retired: { 'accounts/gone': 'merged' } });
  put('docs/journeys/platform.json', JSON.stringify(manifest));
  const { errors, warnings } = check({ inputs: root, repo: root });
  assert.deepEqual(errors, []);
  assert.ok(warnings.length > 0);
  assert.ok(warnings.every(warning => warning.startsWith('accounts/sign-in: ')));
});

it('compares stories with the previous release tag in git', () => {
  const { root, put } = repoFixture();
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  git('init', '-q');
  git('-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', 'commit', '-q', '--allow-empty', '-m', 'root');
  git('add', '-A');
  git('-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'stories');
  git('-c', 'tag.gpgsign=false', 'tag', 'v0.0.1');
  put('docs/stories/accounts/sign-in.md', storyText('mvp', 'web, Android'));
  rmSync(path.join(root, 'docs/stories/accounts/gone.md'));
  git('add', '-A');
  git('-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'drop');
  assert.equal(previousReleaseTag(root), 'v0.0.1');
  assert.deepEqual(checkHistory({ root, since: 'v0.0.1' }), [
    'accounts/gone: deleted or renamed without an entry in journeys/retired.json',
    'accounts/sign-in: ios removed from Platforms without a "ios · not built: <reason>" entry',
    'accounts/sign-in: macos removed from Platforms without a "macos · not built: <reason>" entry',
    'accounts/sign-in: tui removed from Platforms without a "tui · not built: <reason>" entry',
  ]);
});

it('refuses history on a shallow clone and passes only when no release tag exists at all', () => {
  const { root, put } = repoFixture();
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  const commit = message =>
    git(root, '-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', 'commit', '-q', '--allow-empty', '-m', message);
  git(root, 'init', '-q');
  git(root, 'add', '-A');
  commit('one');
  assert.deepEqual(history({ root }), { problems: [] });
  git(root, '-c', 'tag.gpgsign=false', 'tag', 'v0.0.1');
  put('docs/stories/accounts/extra.md', storyText());
  git(root, 'add', '-A');
  commit('two');
  commit('three');
  const shallow = mkdtempSync(path.join(tmpdir(), 'pattern-shallow-'));
  cleanup.push(shallow);
  git(shallow, 'clone', '-q', '--depth', '1', `file://${root}`, 'repo');
  assert.deepEqual(history({ root: path.join(shallow, 'repo') }).problems, [
    'shallow clone: fetch the full history and tags before checking story history',
  ]);
  assert.deepEqual(history({ root }), { since: 'v0.0.1', problems: [] });
});
