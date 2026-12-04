import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compareStep } from './compare.mjs';
import { decodePng } from './png.mjs';
import { platforms, repoRoot } from './registry.mjs';

export const defaultRoot = () => process.env.JOURNEYS_CAPTURE ?? join(repoRoot, 'journey-captures');

export function parseArgs(argv) {
  const roots = [defaultRoot()];
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--captures') roots.push(argv[++i]);
    else if (argv[i].startsWith('--captures=')) roots.push(argv[i].slice('--captures='.length));
    else rest.push(argv[i]);
  }
  return {
    roots,
    story: rest.find(arg => !arg.startsWith('--')),
    allowNew: rest.includes('--new'),
  };
}

// The value after `--<name>`, or undefined when it is absent or is itself a flag.
export function optionValue(argv, name) {
  const at = argv.indexOf(`--${name}`);
  const value = at < 0 ? undefined : argv[at + 1];
  return value && !value.startsWith('--') ? value : undefined;
}

export function captureFile(roots, platform, story, step, extension = 'png') {
  return roots
    .map(root => join(root, platform, story, `${step}.${extension}`))
    .find(file => existsSync(file));
}

export const baselineRoot = join(repoRoot, 'docs', 'screenshots');

export function compareCaptures({
  roots,
  story,
  step,
  required,
  ignored,
  content,
  baselines = baselineRoot,
  steps = [step],
  done = false,
  allowNew = false,
}) {
  const read = file => (file ? decodePng(readFileSync(file)) : undefined);
  const readJson = file => (file ? JSON.parse(readFileSync(file, 'utf8')) : undefined);
  const images = Object.fromEntries(
    platforms.map(platform => [platform, read(captureFile(roots, platform, story, step))]),
  );
  const structures = Object.fromEntries(
    platforms.map(platform => [
      platform,
      readJson(captureFile(roots, platform, story, step, 'json')),
    ]),
  );
  const approved = Object.fromEntries(
    platforms.map(platform => [platform, read(captureFile([baselines], platform, story, step))]),
  );
  // A platform that already has any approved step, or a done story, must have
  // a baseline for every step; a missing one was deleted, not never approved.
  const expectBaseline = allowNew
    ? []
    : platforms.filter(
        platform =>
          done || steps.some(sibling => captureFile([baselines], platform, story, sibling)),
      );
  return compareStep({
    images,
    structures,
    baselines: approved,
    expectBaseline,
    required,
    ignored,
    content,
  });
}
