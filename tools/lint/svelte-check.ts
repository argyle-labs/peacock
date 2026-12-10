import { spawnSync } from "node:child_process";
import { relative, resolve } from "node:path";

const toolsDir = resolve(import.meta.dirname, "..");
const generated = [resolve("src/lib/client")];

const excluded = (file: string): boolean => {
  const abs = resolve(file);
  return [toolsDir, ...generated].some(
    (dir) => !relative(dir, abs).startsWith(".."),
  );
};

const run = spawnSync(
  "svelte-check",
  [
    "--tsconfig",
    "./tsconfig.json",
    "--output",
    "machine",
    ...process.argv.slice(2),
  ],
  {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    shell: process.platform === "win32",
  },
);
if (run.error) throw run.error;

const diagnostic = /^\d+ (ERROR|WARNING) "([^"]+)" (\d+:\d+) (.*)$/;
const findings = run.stdout
  .split("\n")
  .map((line) => diagnostic.exec(line))
  .filter((match) => match !== null)
  .filter(([, , file = ""]) => !excluded(file));

for (const [, level = "", file = "", at = "", message = ""] of findings) {
  console.log(`${level} ${file}:${at} ${message}`);
}
if (!run.stdout.includes(" COMPLETED ")) {
  console.error(run.stdout);
  console.error("svelte-check did not complete");
  process.exit(1);
}
console.log(
  `svelte-check: ${findings.length} finding(s) outside generated code and tools/`,
);
process.exit(findings.length === 0 ? 0 : 1);
