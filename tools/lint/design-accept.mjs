import { accept, repoRoot } from './design-boards.mjs';

const names = process.argv.slice(2);
if (!names.length) {
  console.error('usage: npm run design:accept <file...>');
  process.exit(1);
}
accept(repoRoot, names);
