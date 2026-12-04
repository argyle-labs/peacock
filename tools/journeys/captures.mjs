import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from './registry.mjs';

export const defaultRoot = () =>
  process.env.JOURNEYS_CAPTURE ?? join(repoRoot, 'journey-captures');

export function parseArgs(argv) {
  const roots = [defaultRoot()];
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--captures') roots.push(argv[++i]);
    else if (argv[i].startsWith('--captures=')) roots.push(argv[i].slice('--captures='.length));
    else rest.push(argv[i]);
  }
  return { roots, story: rest.find(arg => !arg.startsWith('--')) };
}

export function captureFile(roots, platform, story, step, extension = 'png') {
  return roots
    .map(root => join(root, platform, story, `${step}.${extension}`))
    .find(file => existsSync(file));
}
