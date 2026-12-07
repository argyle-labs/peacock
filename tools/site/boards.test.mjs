import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, it } from 'node:test';
import { repoRoot } from '../story/story.mjs';
import { designLink, designTarget, renderDesigns, storyDesigns, themes, viewportOfWidth } from './boards.mjs';

const out = mkdtempSync(path.join(tmpdir(), 'designs-'));
after(() => rmSync(out, { recursive: true, force: true }));

it('names a design by story, step, theme and viewport inside the output directory', () => {
  assert.equal(
    designTarget(out, { id: 'accounts/sign-in', step: '_story' }, 'dark', 'phone'),
    path.join(out, 'accounts/sign-in/design/_story.dark.phone.png'),
  );
  assert.equal(
    designTarget(out, { id: 'accounts/sign-in', step: 'empty' }, 'light', 'desktop'),
    path.join(out, 'accounts/sign-in/design/empty.light.desktop.png'),
  );
});

it('refuses a story id, step, theme or viewport outside the safe pattern', () => {
  for (const id of ['../sign-in', 'accounts/../../x', 'accounts', 'Accounts/sign-in', '/etc/passwd', 'a/b/c'])
    assert.throws(() => designTarget(out, { id, step: '_story' }, 'light', 'phone'), /must match/, id);
  for (const step of ['..', '../x', 'Empty', '_other', 'a.b'])
    assert.throws(() => designTarget(out, { id: 'a/b', step }, 'light', 'phone'), /must match/, step);
  assert.throws(() => designTarget(out, { id: 'a/b', step: '_story' }, '../x', 'phone'), /unknown theme/);
  assert.throws(() => designTarget(out, { id: 'a/b', step: '_story' }, 'light', 'mobile'), /unknown design viewport/);
});

it('names the dark twin of a board', () => {
  assert.equal(themes.light('SignIn.dc.html'), 'SignIn.dc.html');
  assert.equal(themes.dark('SignIn.dc.html'), 'SignInDark.dc.html');
});

it('reads a story design link and refuses unsafe boards and anchors', () => {
  assert.deepEqual(designLink('Design: [SignIn](../../design/boards/SignIn.dc.html#sign-in)', 'a/b'), {
    label: 'SignIn',
    board: 'SignIn.dc.html',
    anchor: 'sign-in',
    steps: [],
  });
  assert.equal(designLink('no design', 'a/b'), undefined);
  assert.throws(() => designLink('Design: [X](../X.html#x)', 'a/b'), /must match/);
  assert.throws(() => designLink('Design: [X](../X.dc.html#../x)', 'a/b'), /must match/);
});

it('reads the journey steps a Design line draws in frames of their own and refuses unsafe or reserved ones', () => {
  assert.deepEqual(designLink('Design: [X](../X.dc.html#x) · steps: busy, stopped', 'a/b').steps, ['busy', 'stopped']);
  assert.throws(() => designLink('Design: [X](../X.dc.html#x) · steps: ../busy', 'a/b'), /design step \.\.\/busy must match/);
  assert.throws(() => designLink('Design: [X](../X.dc.html#x) · steps: detail', 'a/b'), /design step detail is reserved/);
  assert.throws(() => designLink('Design: [X](../X.dc.html#x) · steps: _story', 'a/b'), /must match/);
  assert.throws(() => designLink('Design: [X](../X.dc.html#x) · steps: busy, failed, busy', 'a/b'), /design step busy is named twice/);
});

// A story with no committed design at all is design pending; the renderer
// decides that from the board and gates.json.
it('lists a design for every committed design image, and a story with any design has them all', () => {
  const journeys = path.join(repoRoot, 'docs/journeys');
  const committed = readdirSync(journeys, { recursive: true })
    .filter(file => /\/design\/[^/]+\.png$/.test(file))
    .map(file => file.split(path.sep).join('/'))
    .sort();
  const listed = storyDesigns(repoRoot)
    .flatMap(design => Object.keys(themes).map(theme => path.relative(journeys, designTarget(journeys, design, theme, design.viewport))))
    .map(file => file.split(path.sep).join('/'))
    .sort();
  const story = file => file.split('/design/')[0];
  const drawn = new Set(committed.map(story));
  assert.ok(drawn.size > 0);
  assert.deepEqual(committed, listed.filter(file => drawn.has(story(file))));
});

it('lists the top-level and detail frame of each story at every viewport, phone first', () => {
  const root = mkdtempSync(path.join(out, 'root-'));
  const put = (file, text) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  };
  put('docs/stories/accounts/sign-in.md', '# Sign in\n\nDesign: [SignIn](../../design/boards/SignIn.dc.html#sign-in)\n');
  put('docs/stories/fleet/no-design.md', '# None\n');
  const design = (step, anchor, viewport) => ({
    id: 'accounts/sign-in',
    step,
    board: 'SignIn.dc.html',
    anchor,
    viewport,
    story: 'sign-in',
    declared: false,
    mvp: false,
  });
  assert.deepEqual(storyDesigns(root), [
    design('_story', 'sign-in-phone', 'phone'),
    design('_story', 'sign-in-foldable', 'foldable'),
    design('_story', 'sign-in-tablet', 'tablet'),
    design('_story', 'sign-in-desktop', 'desktop'),
    design('detail', 'sign-in-detail-phone', 'phone'),
    design('detail', 'sign-in-detail-foldable', 'foldable'),
    design('detail', 'sign-in-detail-tablet', 'tablet'),
    design('detail', 'sign-in-detail-desktop', 'desktop'),
  ]);
});

it('names the design viewport a frame is drawn at from its measured width', () => {
  assert.equal(viewportOfWidth(390), 'phone');
  assert.equal(viewportOfWidth(690.4), 'foldable');
  assert.equal(viewportOfWidth(819.6), 'tablet');
  assert.equal(viewportOfWidth(1280), 'desktop');
  for (const width of [0, 389, 500, 821, 1440]) assert.equal(viewportOfWidth(width), undefined, String(width));
});

it('adds a frame at every viewport for each journey step a story draws on its own', () => {
  const root = mkdtempSync(path.join(out, 'root-'));
  const put = (file, text) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  };
  const link = steps => `# Control\n\nScope: mvp · decided · x\n\nDesign: [S](../../design/boards/S.dc.html#control) · steps: ${steps}\n`;
  put('journeys/steps.json', JSON.stringify({ 'services/control': { steps: ['running', 'busy', 'failed'] } }));
  put('docs/stories/services/control.md', link('busy, failed'));
  const designs = storyDesigns(root);
  assert.deepEqual(
    designs.slice(8).map(({ step, anchor }) => `${step} ${anchor}`),
    [
      'busy control-busy-phone',
      'busy control-busy-foldable',
      'busy control-busy-tablet',
      'busy control-busy-desktop',
      'failed control-failed-phone',
      'failed control-failed-foldable',
      'failed control-failed-tablet',
      'failed control-failed-desktop',
    ],
  );
  assert.equal(designs.length, 16);
  assert.ok(designs.every(design => design.story === 'control' && design.declared && design.mvp));
  put('docs/stories/services/control.md', link('busy, gone'));
  assert.throws(() => storyDesigns(root), /services\/control: design step gone is not one of the story's journey steps/);
});

it('refuses an unsafe board or anchor before opening a browser', async () => {
  await assert.rejects(renderDesigns(out, out, [{ id: 'a/b', step: '_story', board: '../x.dc.html', anchor: 'a' }]), /must match/);
  await assert.rejects(
    renderDesigns(out, out, [{ id: 'a/b', step: '_story', board: 'X.dc.html', anchor: 'a"],x' }]),
    /must match/,
  );
});
