import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { loadSteps, repoRoot } from '../journeys/registry.mjs';
import {
  CALL_SURFACES,
  FAIL,
  NATIVE_SURFACES,
  PASS,
  RUN,
  SURFACES,
  at,
  cell,
  cliArgv,
  compareSurfaces,
  evaluateCall,
  evaluateWeb,
  exitCode,
  failures,
  planCell,
  resolveTemplates,
  shownValues,
  summarise,
} from './matrix.mjs';
import { renderReport } from './report.mjs';
import { runCli, startApi, startMcp, startWeb, visit } from './surfaces.mjs';

const { values: options } = parseArgs({
  options: {
    base: { type: 'string', default: 'https://orca.scottkey.me' },
    target: { type: 'string' },
    story: { type: 'string' },
    surfaces: { type: 'string', default: 'cli,mcp,api,web' },
    out: { type: 'string', default: join(repoRoot, 'tools', 'parity', 'out') },
    execute: { type: 'boolean', default: false },
  },
});

const registry = loadSteps();
const mapping = JSON.parse(readFileSync(join(repoRoot, 'journeys', 'surfaces.json'), 'utf8'));
const storiesDir = join(repoRoot, 'docs', 'stories');
const documented = readdirSync(storiesDir, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .flatMap(entry =>
    readdirSync(join(storiesDir, entry.name))
      .filter(name => name.endsWith('.md'))
      .map(name => `${entry.name}/${name.slice(0, -3)}`),
  )
  .sort();
const stories = [...new Set([...Object.keys(registry), ...documented])].filter(
  story => !options.story || story === options.story,
);
if (!stories.length) {
  console.error(`no story "${options.story}"; stories: ${documented.join(', ')}`);
  process.exit(2);
}

const selected = options.surfaces.split(',').map(name => name.trim());
const session = readFileSync(
  join(process.env.ORCA_HOME ?? join(homedir(), '.orca'), 'session'),
  'utf8',
).trim();
const targetName = options.target ?? mapping.target;

const roster = await runCli(['system', 'list', '--limit', '200']);
const targetId = roster.ok
  ? roster.data.members?.find(member => member.hostname === targetName)?.id
  : undefined;
if (!targetId) {
  console.error(
    `cannot resolve target system "${targetName}": ${roster.cause ?? 'not in system list'}`,
  );
  process.exit(2);
}
const vars = {
  target: targetId,
  run: Date.now().toString(36),
  secret: randomBytes(18).toString('base64url'),
};

const needs = surface => selected.includes(surface);
const mcp = needs('mcp') ? await startMcp() : null;
const api = needs('api') ? await startApi({ base: options.base, session }) : null;
const browser = needs('web') ? await startWeb() : null;
const callers = {
  cli: (verb, args, spec) => runCli(resolveTemplates(cliArgv(verb, args, spec.cli), vars).value),
  mcp: (verb, args) => mcp.call(verb, args),
  api: (verb, args) => api.call(verb, args),
};

const surfaceOptions = { execute: options.execute, surfaces: selected };
const rows = [];

async function runStep(story, step, entry, spec) {
  const cells = Object.fromEntries(
    SURFACES.map(surface => [surface, planCell(spec, surface, surfaceOptions)]),
  );
  const row = { story, step, verb: spec?.verb ?? null, mutates: Boolean(spec?.mutates), cells };
  rows.push(row);
  if (!spec) return;

  const { value: args, unresolved } = resolveTemplates(spec.args ?? {}, vars);
  const outcomes = {};
  for (const surface of CALL_SURFACES) {
    if (cells[surface].status !== RUN) continue;
    if (unresolved.length) {
      cells[surface] = cell(FAIL, `no value for ${unresolved.map(name => `{${name}}`).join(', ')}`);
      continue;
    }
    outcomes[surface] = await callers[surface](spec.verb, args, spec);
    cells[surface] = evaluateCall(outcomes[surface], spec);
  }
  for (const [surface, cause] of Object.entries(compareSurfaces(outcomes, cells, spec))) {
    cells[surface] = cell(FAIL, cause);
  }

  const reference = ['api', 'cli', 'mcp'].find(surface => cells[surface].status === PASS);
  const data = reference ? outcomes[reference].data : undefined;
  for (const [name, path] of Object.entries(spec.capture ?? {})) {
    if (data !== undefined && at(data, path) !== undefined) vars[name] = at(data, path);
  }

  if (cells.web.status !== RUN) return;
  const resolved = resolveTemplates(
    {
      screen: spec.screen ?? entry.screen,
      must: spec.must ?? [],
      actions: spec.web?.actions ?? [],
    },
    vars,
  ).value;
  const [category, slug] = story.split('/');
  const shot = join(options.out, category, slug, `${step}.png`);
  const page = await visit(browser, {
    base: options.base,
    session,
    screen: resolved.screen,
    signedOut: spec.web?.signedOut,
    actions: resolved.actions,
    shot,
  });
  row.screenshot = relative(options.out, shot);
  // Values only the api result proves; a step with no api result checks its `must` alone.
  const fromApi = cells.api.status === PASS ? shownValues(outcomes.api.data, spec) : [];
  cells.web = evaluateWeb(page, {
    screen: resolved.screen,
    expected: [...resolved.must, ...fromApi],
    signedOut: spec.web?.signedOut,
    interaction: spec.interaction,
    actions: resolved.actions,
  });
}

try {
  for (const story of stories) {
    const entry = mapping.stories[story] ?? { steps: {} };
    const registered = registry[story]?.steps ?? [];
    const steps = [...new Set([...registered, ...Object.keys(entry.steps)])];
    if (!steps.length) {
      const cells = Object.fromEntries(
        SURFACES.map(surface => [
          surface,
          NATIVE_SURFACES.includes(surface)
            ? planCell(null, surface)
            : cell(FAIL, 'story has no steps in journeys/steps.json'),
        ]),
      );
      rows.push({ story, step: '(no steps)', verb: null, mutates: false, cells });
      continue;
    }
    for (const step of steps) await runStep(story, step, entry, entry.steps[step]);
  }
} finally {
  await mcp?.close();
  await browser?.close();
}

const summary = summarise(rows);
const meta = {
  base: options.base,
  target: targetName,
  execute: options.execute,
  surfaces: selected,
  startedAt: new Date().toISOString(),
};
mkdirSync(options.out, { recursive: true });
writeFileSync(join(options.out, 'matrix.json'), JSON.stringify({ meta, summary, rows }, null, 2));
writeFileSync(join(options.out, 'index.html'), renderReport({ meta, rows, summary }));

for (const [story, verdicts] of Object.entries(summary.verdicts)) {
  console.log(`${story}: ${SURFACES.map(surface => `${surface}=${verdicts[surface]}`).join(' ')}`);
}
for (const failure of failures(rows)) {
  console.log(`FAIL ${failure.story} ${failure.step} ${failure.surface}: ${failure.cause}`);
}
console.log(join(options.out, 'index.html'));
process.exit(exitCode(rows));
