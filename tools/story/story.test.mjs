import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { it } from 'node:test';
import { generate, parseStory } from './story.mjs';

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

void it('reads the title, story, platforms and only the numbered criteria', () => {
  assert.deepEqual(parseStory(story), {
    title: 'Wave hello',
    story: 'As an operator, I want to wave so that the fleet knows I am here.',
    steps: ['The wave button is shown.', 'Pressing it waves.'],
    platforms: ['web', 'ios', 'android', 'tui'],
  });
});

void it('scaffolds web files and records web, iOS and Android paths', () => {
  const root = mkdtempSync(join(tmpdir(), 'story-'));
  mkdirSync(join(root, 'docs/stories/demo'), { recursive: true });
  mkdirSync(join(root, 'journeys'));
  writeFileSync(join(root, 'docs/stories/demo/wave-hello.md'), story);
  writeFileSync(join(root, 'journeys/steps.json'), '{}\n');
  writeFileSync(join(root, 'journeys/coverage.json'), '{}\n');
  const { written } = generate('demo/wave-hello', root);
  assert.equal(written.length, 7);
  const journey = readFileSync(join(root, 'ui/packages/app/e2e/journey-wave-hello.spec.ts'), 'utf8');
  assert.match(journey, /criterion 2: Pressing it waves\./);
  const parsed = /** @type {unknown} */ (JSON.parse(readFileSync(join(root, 'journeys/coverage.json'), 'utf8')));
  const wave = /** @type {Record<string, { ios: object, web: { state: string } }>} */ (parsed)['demo/wave-hello'];
  assert.ok(wave);
  assert.deepEqual(wave.ios, {
    state: 'pending',
    repo: 'argyle-labs/orca-ios',
    flow: 'wave-hello.yaml',
    screen: 'WaveHelloScreen',
  });
  assert.equal(wave.web.state, 'spec');
  const again = generate('demo/wave-hello', root);
  assert.equal(again.written.length, 0);
});
