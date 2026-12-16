import { strict as assert } from 'node:assert';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { it } from 'node:test';
import { build, escape, inside, write } from './site.mjs';
import { changedShots, render } from './shots-diff.mjs';

process.env['GITEA_URL'] = 'https://git.example';
process.env['GITHUB_REPOSITORY'] = 'argyle-labs/peacock';
const story = `# Sign in

As an operator, I want to sign in so that I can act as myself.

Platforms: web, iOS · Starts: signed out

Scope: mvp · proposed · Every client starts here.

Design: [SignIn](../../design/boards/SignIn.dc.html#sign-in)

## Acceptance criteria

1. Opening the client shows the sign-in screen.
`;

function fixtureRepo(markdown = story) {
  const root = mkdtempSync(path.join(tmpdir(), 'site-'));
  const put = (file, text) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  };
  put('docs/stories/accounts/sign-in.md', markdown);
  put(
    'docs/design/boards/SignIn.dc.html',
    '<script src="./support.js"></script><span id="sign-in"></span><div style="width:390px">board</div>',
  );
  put('docs/design/boards/support.js', 'new Function("")');
  put('docs/journeys/accounts/sign-in/implementation/empty.light.phone.png', 'png');
  put('docs/journeys/accounts/sign-in/implementation/empty.dark.tablet.png', 'png');
  put('docs/journeys/platform.json', JSON.stringify({ themes: ['light', 'dark'], viewports: ['tablet', 'phone'], primaryViewport: 'phone' }));
  put('journeys/steps.json', JSON.stringify({ 'accounts/sign-in': { steps: ['empty'] } }));
  put('journeys/coverage.json', JSON.stringify({ 'accounts/sign-in': { web: { state: 'spec' }, ios: { state: 'pending' } } }));
  return root;
}

it('builds a page per story plus milestone and category indexes', () => {
  const { files, images } = build({ root: fixtureRepo(), ref: 'abc123' });
  assert.match(files.get('index.html'), /href="\/storybook\/"/);
  assert.match(files.get('index.html'), /href="\/docs"/);
  assert.ok(![...files.keys()].some(file => file.startsWith('api/')));
  assert.match(files.get('milestones.html'), /<td>captured<\/td><td>pending<\/td>/);
  assert.match(files.get('categories.html'), /href="stories\/accounts\/sign-in\.html"/);
  const signIn = files.get('stories/accounts/sign-in.html');
  assert.match(signIn, /<h3 id="empty">empty<\/h3>/);
  assert.match(signIn, /src="\.\.\/\.\.\/shots\/web\/accounts\/sign-in\/empty\.png"/);
  assert.match(signIn, /not built/);
  assert.match(signIn, /href="https:\/\/git\.example\/argyle-labs\/peacock\/src\/commit\/abc123\/docs\/design\/boards\/SignIn\.dc\.html"/);
  assert.match(signIn, /<img class="board" src="\.\.\/\.\.\/boards\/SignIn-sign-in\.png"/);
  assert.deepEqual(images, [
    ['docs/journeys/accounts/sign-in/implementation/empty.light.phone.png', 'shots/web/accounts/sign-in/empty.png'],
  ]);
});

it("reads the content variant from the built repo's web manifest", () => {
  const root = fixtureRepo();
  writeFileSync(
    path.join(root, 'docs/journeys/platform.json'),
    JSON.stringify({ themes: ['dark'], viewports: ['tablet'], primaryViewport: 'tablet', contentTheme: 'dark' }),
  );
  assert.deepEqual(build({ root, ref: 'abc123' }).images, [
    ['docs/journeys/accounts/sign-in/implementation/empty.dark.tablet.png', 'shots/web/accounts/sign-in/empty.png'],
  ]);
});

async function writeFixture() {
  const root = fixtureRepo();
  const out = path.join(root, 'site-dist');
  mkdirSync(out);
  writeFileSync(path.join(out, 'stale.html'), 'old');
  const rendered = [];
  const pages = await write(root, out, {
    ref: 'abc123',
    render: async (boardsDir, shots) => {
      rendered.push({ boardsDir, shots });
      for (const { target } of shots) writeFileSync(target, 'png');
    },
  });
  return { root, out, pages, rendered };
}

const linkRel = link => {
  const match = /\srel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s/>]+))/i.exec(link);
  return (match?.[1] ?? match?.[2] ?? match?.[3])?.trim().toLowerCase();
};

const allEntries = dir =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(entry => !entry.isDirectory())
    .map(entry => ({ file: path.relative(dir, path.join(entry.parentPath, entry.name)), regular: entry.isFile() }));

it('writes pages, stylesheet, screenshots and rendered boards to a fresh output directory', async () => {
  const { root, out, pages, rendered } = await writeFixture();
  assert.equal(pages, 5);
  assert.deepEqual(rendered, [
    {
      boardsDir: path.join(root, 'docs/design/boards'),
      shots: [{ board: 'SignIn.dc.html', anchor: 'sign-in', target: path.join(out, 'boards/SignIn-sign-in.png') }],
    },
  ]);
  assert.ok(!existsSync(path.join(out, 'stale.html')));
  assert.match(readFileSync(path.join(out, 'style.css'), 'utf8'), /body\{/);
  assert.match(readFileSync(path.join(out, 'stories/accounts/sign-in.html'), 'utf8'), /<h1>Sign in<\/h1>/);
  assert.equal(readFileSync(path.join(out, 'shots/web/accounts/sign-in/empty.png'), 'utf8'), 'png');
  assert.equal(readFileSync(path.join(out, 'boards/SignIn-sign-in.png'), 'utf8'), 'png');
});

it('lists only changed screenshots as before and after linked to the story step', () => {
  const changes = changedShots(
    'M\tdocs/screenshots/ios/accounts/sign-in/empty.png\nA\tdocs/journeys/systems/see-systems/implementation/roster.dark.desktop.png\nA\tdocs/journeys/systems/see-systems/implementation/roster.light.phone.json\nM\tREADME.md\n',
  );
  assert.equal(changes.length, 2);
  const text = render(changes, { raw: 'R', docs: 'https://docs.example/journeys', base: 'b', head: 'h' });
  assert.match(text, /\[accounts\/sign-in · empty\]\(https:\/\/docs\.example\/journeys\/stories\/accounts\/sign-in\.html#empty\) \| ios \| !\[\]\(R\/b\/docs/);
  assert.match(text, /\| web\.dark\.desktop \| new \| !\[\]\(R\/h\/docs\/journeys\/systems\/see-systems\/implementation\/roster\.dark\.desktop\.png/);
  assert.match(render(changes, { raw: 'R', base: 'b', head: 'h' }), /^\| accounts\/sign-in · empty \| ios \|/m);
  assert.equal(render([], { raw: 'R', docs: 'D', base: 'b', head: 'h' }), 'No journey screenshots changed.\n');
});

it('writes only HTML, CSS and PNG files, with no inline style or script, for orca\'s CSP', async () => {
  const { out } = await writeFixture();
  const entries = allEntries(out);
  assert.match(readFileSync(path.join(out, 'stories/accounts/sign-in.html'), 'utf8'), /<link rel="stylesheet" href="\.\.\/\.\.\/style\.css">/);
  for (const { file, regular } of entries) {
    assert.ok(regular, `${file} is not a regular file`);
    assert.match(file, /\.(html|css|png)$/, file);
    if (!file.endsWith('.html')) continue;
    const html = readFileSync(path.join(out, file), 'utf8');
    for (const [link] of html.matchAll(/<link\b[^>]*>/gi)) {
      assert.equal(linkRel(link), 'stylesheet', `${file}: ${link}`);
    }
    assert.doesNotMatch(html, /<style|\sstyle=|<script|\son[a-z]+=|javascript:|<iframe|<object|<embed|<base|http-equiv/i, file);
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

it('fails the build on a board name or anchor outside the safe pattern', () => {
  for (const design of [
    '[SignIn](../../design/boards/Sign-In.dc.html#sign-in)',
    '[SignIn](../../design/boards/SignIn.html#sign-in)',
    `[SignIn](../../design/boards/SignIn.dc.html#sign"],x')`,
    '[SignIn](../../design/boards/SignIn.dc.html#../up)',
    '[SignIn](../../design/boards/SignIn.dc.html#Sign-In)',
  ]) {
    const root = fixtureRepo(story.replace(/^Design: .*$/m, `Design: ${design}`));
    assert.throws(() => build({ root, ref: 'abc123' }), /must match/, design);
  }
});

it('refuses output paths that resolve outside the output directory', () => {
  const out = path.join(tmpdir(), 'site-out');
  assert.equal(inside(out, 'boards/SignIn-sign-in.png'), path.join(out, 'boards/SignIn-sign-in.png'));
  assert.throws(() => inside(out, '../escape.png'), /outside/);
  assert.throws(() => inside(out, '/etc/escape.png'), /outside/);
  assert.throws(() => inside(out, '.'), /outside/);
});

it('accepts stylesheet links in any attribute order and refuses other rels', () => {
  assert.equal(linkRel('<link href="s.css" rel="stylesheet" />'), 'stylesheet');
  assert.equal(linkRel("<link rel='StyleSheet' href=s.css>"), 'stylesheet');
  assert.equal(linkRel('<link rel=stylesheet href=s.css/>'), 'stylesheet');
  assert.equal(linkRel('<link href="x" rel="preconnect">'), 'preconnect');
  assert.equal(linkRel('<link href="x">'), undefined);
});
