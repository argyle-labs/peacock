import { strict as assert } from 'node:assert';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { it } from 'node:test';
import { generate, optionAt, parseStory } from './story.mjs';

const story = `# Wave hello

As an operator, I want to wave so that the fleet knows I am here.

Platforms: web, iOS, Android, TUI · Starts: signed in

Design: [SignIn](../../design/boards/SignIn.dc.html#wave-hello)

## Acceptance criteria

1. The wave button is shown.
2. Pressing it waves.

## Notes

1. Not a step.
`;

const ui = 'Packages/OrcaKit/Sources/OrcaUI';

/** @param {{ ios?: boolean, steps?: object, coverage?: object }} [options] */
function fixture({ ios = true, steps = {}, coverage = {} } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'story-'));
  mkdirSync(join(root, 'docs/stories/demo'), { recursive: true });
  mkdirSync(join(root, 'journeys'));
  writeFileSync(join(root, 'docs/stories/demo/wave-hello.md'), story);
  writeFileSync(join(root, 'journeys/steps.json'), `${JSON.stringify(steps)}\n`);
  writeFileSync(join(root, 'journeys/coverage.json'), `${JSON.stringify(coverage)}\n`);
  const iosRoot = join(root, 'orca-ios');
  if (ios) {
    mkdirSync(join(iosRoot, ui), { recursive: true });
    writeFileSync(join(iosRoot, 'project.yml'), '');
    writeFileSync(join(iosRoot, 'destinations.json'), '[]\n');
  }
  return { root, iosRoot };
}

/**
 * @param {string} root
 * @param {string} file
 */
const read = (root, file) => readFileSync(join(root, file), 'utf8');
/** @param {string} root */
function waveOf(root) {
  const parsed = /** @type {unknown} */ (JSON.parse(read(root, 'journeys/coverage.json')));
  const coverage = /** @type {Record<string, { ios: object & { state: string }, web: { state: string } }>} */ (parsed);
  const entry = coverage['demo/wave-hello'];
  if (!entry) throw new Error('no coverage for demo/wave-hello');
  return entry;
}
void it('reads the title, story, platforms and only the numbered criteria', () => {
  assert.deepEqual(parseStory(story), {
    title: 'Wave hello',
    story: 'As an operator, I want to wave so that the fleet knows I am here.',
    steps: ['The wave button is shown.', 'Pressing it waves.'],
    platforms: ['web', 'ios', 'android', 'tui'],
  });
});

void it('scaffolds web files and records web, iOS and Android paths', () => {
  const { root, iosRoot } = fixture();
  const { written } = generate('demo/wave-hello', root, undefined, iosRoot);
  assert.equal(written.length, 12);
  const journey = read(root, 'ui/packages/app/e2e/journey-wave-hello.spec.ts');
  assert.match(journey, /criterion 2: Pressing it waves\./);
  assert.deepEqual(waveOf(root).ios, {
    state: 'scaffolded',
    repo: 'argyle-labs/orca-ios',
    flow: 'wave-hello.yaml',
    screen: 'WaveHelloScreen',
  });
  assert.equal(waveOf(root).web.state, 'spec');
  assert.match(read(iosRoot, `${ui}/Demo/WaveHelloScreen.swift`), /WaveHello\(client: client\)/);
  assert.match(read(iosRoot, 'Packages/OrcaKit/Sources/OrcaKit/Demo/WaveHello.swift'), /guard !loading/);
  assert.deepEqual(JSON.parse(read(iosRoot, 'destinations.json')), ['demo/wave-hello']);
  assert.match(read(iosRoot, `${ui}/Destination.swift`), /case \.waveHello: WaveHelloScreen\(client: client\)/);
  const flow = read(iosRoot, 'maestro/wave-hello.yaml');
  assert.match(flow, /tags:\n {2}- demo\n/);
  assert.match(flow, /- takeScreenshot: result\n$/);
  assert.equal(generate('demo/wave-hello', root, undefined, iosRoot).written.length, 0);
});

void it('leaves a hand-built iOS screen alone and keeps the story pending', () => {
  const { root, iosRoot } = fixture();
  mkdirSync(join(iosRoot, `${ui}/Demo`));
  writeFileSync(join(iosRoot, `${ui}/Demo/WaveHelloScreen.swift`), 'struct WaveHelloScreen {}\n');
  const { written } = generate('demo/wave-hello', root, undefined, iosRoot);
  assert.equal(written.some(file => file.startsWith('orca-ios/')), false);
  assert.equal(waveOf(root).ios.state, 'pending');
});

void it('refuses a Destination.swift that drifted from destinations.json and writes nothing', () => {
  const { root, iosRoot } = fixture();
  writeFileSync(join(iosRoot, `${ui}/Destination.swift`), 'hand edited\n');
  assert.throws(() => generate('demo/wave-hello', root, undefined, iosRoot), /differs from destinations.json/);
  assert.equal(existsSync(join(root, 'ui')), false);
});

void it('rejects bad ids, Swift keywords and step names before writing', () => {
  const { root, iosRoot } = fixture({ steps: { 'demo/wave-hello': { steps: ['bad: step'] } } });
  assert.throws(() => generate('Demo/wave', root, undefined, iosRoot), /must match/);
  assert.throws(() => generate('demo/default', root, undefined, iosRoot), /Swift keyword default/);
  assert.throws(() => generate('demo/wave-hello', root, undefined, iosRoot), /step name "bad: step"/);
  assert.equal(existsSync(join(root, 'ui')), false);
});

void it('needs the iOS checkout only while iOS is pending', () => {
  const { root, iosRoot } = fixture({ ios: false });
  assert.throws(() => generate('demo/wave-hello', root, undefined, iosRoot), /pass --ios <path>/);
  assert.equal(existsSync(join(root, 'ui')), false);
  const built = fixture({ ios: false, coverage: { 'demo/wave-hello': { ios: { state: 'done' } } } });
  generate('demo/wave-hello', built.root, undefined, built.iosRoot);
  assert.equal(waveOf(built.root).ios.state, 'done');
});

void it('fails an option with no value', () => {
  assert.throws(() => optionAt(['demo/wave-hello', '--ios'], '--ios'), /--ios needs a value/);
  assert.throws(() => optionAt(['--ios', '--route', 'x'], '--ios'), /--ios needs a value/);
  const args = ['demo/wave-hello', '--ios', '../orca-ios'];
  assert.equal(optionAt(args, '--ios'), '../orca-ios');
  assert.deepEqual(args, ['demo/wave-hello']);
});

void it('rejects a Swift name another story or type already uses', () => {
  const { root, iosRoot } = fixture();
  mkdirSync(join(root, 'docs/stories/other'));
  writeFileSync(join(root, 'docs/stories/other/wave-hello.md'), story);
  writeFileSync(join(iosRoot, 'destinations.json'), '["other/wave-hello"]\n');
  assert.throws(() => generate('demo/wave-hello', root, undefined, iosRoot), /share the Swift case waveHello/);
  const typed = fixture();
  writeFileSync(join(typed.iosRoot, `${ui}/Taken.swift`), 'final class WaveHello {}\n');
  assert.throws(() => generate('demo/wave-hello', typed.root, undefined, typed.iosRoot), /already declares WaveHello/);
});
