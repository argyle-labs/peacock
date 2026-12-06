import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compareStep } from './compare.mjs';
import { decodePng } from './png.mjs';
import { baselineName, captureName, contentPlatforms, imageKeys, loadWebManifest, repoRoot } from './registry.mjs';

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

export function captureFile(roots, key, story, step, extension = 'png') {
  return roots.map(root => captureName(root, key, story, step, extension)).find(file => existsSync(file));
}

export function baselineFile(root, key, story, step, extension = 'png') {
  const file = baselineName(root, key, story, step, extension);
  return existsSync(file) ? file : undefined;
}

export const baselineRoot = repoRoot;

export function compareCaptures({
  roots,
  story,
  step,
  required,
  requiredImages = required,
  ignored,
  content,
  baselines = baselineRoot,
  steps = [step],
  done = false,
  allowNew = false,
  manifest = loadWebManifest(),
}) {
  const read = file => (file ? decodePng(readFileSync(file)) : undefined);
  const readJson = file => (file ? JSON.parse(readFileSync(file, 'utf8')) : undefined);
  const keys = imageKeys(manifest);
  const images = Object.fromEntries(keys.map(key => [key, read(captureFile(roots, key, story, step))]));
  const structures = Object.fromEntries(
    contentPlatforms(manifest).map(key => [key, readJson(captureFile(roots, key, story, step, 'json'))]),
  );
  const approved = Object.fromEntries(keys.map(key => [key, read(baselineFile(baselines, key, story, step))]));
  // A variant that already has any approved step, or a done story, must have
  // a baseline for every step; a missing one was deleted, not never approved.
  const expectBaseline = allowNew
    ? []
    : keys.filter(key => done || steps.some(sibling => baselineFile(baselines, key, story, sibling)));
  return compareStep({
    images,
    structures,
    baselines: approved,
    expectBaseline,
    required,
    requiredImages,
    ignored,
    content,
  });
}
