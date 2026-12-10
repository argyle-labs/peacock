import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const ORCA_COMMIT = "f759087a0b3594fabe61adfa182a228f2b82cce2";
const source = `https://gitea.scottkey.me/argyle-labs/orca/raw/commit/${ORCA_COMMIT}/projects/eslint-config`;
const target = resolve(
  import.meta.dirname,
  "../../ui/node_modules/@argyle-labs/eslint-config",
);

mkdirSync(target, { recursive: true });
for (const file of [
  "package.json",
  "index.js",
  "index.d.ts",
  "tsconfig.json",
]) {
  const response = await fetch(`${source}/${file}`);
  if (!response.ok)
    throw new Error(`${source}/${file}: HTTP ${String(response.status)}`);
  writeFileSync(join(target, file), await response.text());
}
console.log(`@argyle-labs/eslint-config from orca ${ORCA_COMMIT.slice(0, 12)}`);
