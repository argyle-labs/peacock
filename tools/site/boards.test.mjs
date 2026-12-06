import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, it } from 'node:test';
import { designLink, designTarget, designViewports, renderDesigns, storyDesigns, themes } from './boards.mjs';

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
  });
  assert.equal(designLink('no design', 'a/b'), undefined);
  assert.throws(() => designLink('Design: [X](../X.html#x)', 'a/b'), /must match/);
  assert.throws(() => designLink('Design: [X](../X.dc.html#../x)', 'a/b'), /must match/);
});

it('lists the top-level and detail frame of each story at every viewport, phone first', () => {
  const root = mkdtempSync(path.join(out, 'root-'));
  const put = (file, text) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  };
  put('docs/stories/accounts/sign-in.md', '# Sign in\n\nDesign: [SignIn](../../design/boards/SignIn.dc.html#sign-in)\n');
  put('docs/stories/fleet/no-design.md', '# None\n');
  const design = (step, anchor, viewport) => ({ id: 'accounts/sign-in', step, board: 'SignIn.dc.html', anchor, viewport });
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

it('tells the four design viewports apart by width, phone first', () => {
  assert.deepEqual(designViewports, { phone: 390, foldable: 690, tablet: 820, desktop: 1280 });
});

it('refuses an unsafe board or anchor before opening a browser', async () => {
  await assert.rejects(renderDesigns(out, out, [{ id: 'a/b', step: '_story', board: '../x.dc.html', anchor: 'a' }]), /must match/);
  await assert.rejects(
    renderDesigns(out, out, [{ id: 'a/b', step: '_story', board: 'X.dc.html', anchor: 'a"],x' }]),
    /must match/,
  );
});
