import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { parseScope, storyIdsIn } from '../journey-pattern/check.mjs';
import { loadSteps, repoRoot } from '../journeys/registry.mjs';
import {
  CALL_SURFACES,
  FAIL,
  NATIVE_SURFACES,
  PASS,
  RUN,
  SURFACES,
  applyTier,
  cell,
  cliArgv,
  compareSurfaces,
  evaluateCall,
  evaluateWeb,
  exitCode,
  failures,
  mustFor,
  planCell,
  resolveTemplates,
  shownValues,
  summarise,
  warnings,
} from './matrix.mjs';
import { renderReport } from './report.mjs';
import { assertSafeBase, runCli, startApi, startMcp, startWeb, visit } from './surfaces.mjs';

const { values: options } = parseArgs({
  options: {
    base: { type: 'string', default: process.env['PEACOCK_ORCA_URL'] },
    target: { type: 'string' },
    story: { type: 'string' },
    surfaces: { type: 'string', default: 'cli,mcp,api,web' },
    out: { type: 'string', default: join(repoRoot, 'tools', 'parity', 'out') },
    execute: { type: 'boolean', default: false },
  },
});

const readJson = file => JSON.parse(readFileSync(join(repoRoot, file), 'utf8'));
const readJsonOr = (file, fallback) =>
  existsSync(join(repoRoot, file)) ? readJson(file) : fallback;
const registry = loadSteps();
const mapping = readJson('tools/parity/surfaces.json');
const gates = readJsonOr('journeys/gates.json', {});
const retired = readJsonOr('journeys/retired.json', {});
const live = storyIdsIn(repoRoot).filter(story => !retired[story]);
const stories = live.filter(story => !options.story || story === options.story);
if (!stories.length) {
  console.error(`no story "${options.story}"; stories: ${live.join(', ')}`);
  process.exit(2);
}
const tierOf = story =>
  parseScope(readFileSync(join(repoRoot, 'docs', 'stories', `${story}.md`), 'utf8')).tier;

const selected = options.surfaces.split(',').map(name => name.trim());
if (!options.base) {
  console.error('set --base or PEACOCK_ORCA_URL to the orca instance to check');
  process.exit(2);
}
const needs = surface => selected.includes(surface);
const needsSession = needs('api') || needs('web');
if (needsSession) {
  try {
    assertSafeBase(options.base);
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
}
const session = needsSession
  ? readFileSync(join(process.env.ORCA_HOME ?? join(homedir(), '.orca'), 'session'), 'utf8').trim()
  : null;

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
const runId = Date.now().toString(36);
const varsFor = surface => ({
  target: targetId,
  run: runId,
  probe: `story-surface-probe-${runId}-${surface}`,
});

const surfaceOptions = { execute: options.execute, surfaces: selected };
const rows = [];
let mcp = null;
let api = null;
let browser = null;
const hosts = {};

const callers = {
  cli: (verb, args, argv) => runCli(argv ?? cliArgv(verb, args)),
  mcp: (verb, args) => mcp.call(verb, args),
  api: (verb, args) => api.call(verb, args),
};

// Which orca instance answers each call surface, so only same-instance
// results are compared.
async function identifyHosts() {
  for (const surface of CALL_SURFACES.filter(needs)) {
    const outcome = await callers[surface]('system.detail', {});
    hosts[surface] = outcome.ok ? outcome.data?.machine_id : undefined;
  }
}

async function callStep(surface, spec) {
  const vars = varsFor(surface);
  const { value, unresolved } = resolveTemplates(
    { args: spec.args ?? {}, cli: spec.cli, equals: spec.equals, setup: spec.setup },
    vars,
  );
  if (unresolved.length) {
    return { cell: cell(FAIL, `no value for ${unresolved.map(name => `{${name}}`).join(', ')}`) };
  }
  if (value.setup) {
    const setup = value.setup;
    const prepared = await callers[surface](setup.verb, setup.args ?? {}, setup.cli);
    if (!prepared.ok) return { cell: cell(FAIL, `setup ${setup.verb}: ${prepared.cause}`) };
  }
  const outcome = await callers[surface](spec.verb, value.args, value.cli);
  return { outcome, cell: evaluateCall(outcome, { ...spec, equals: value.equals }) };
}

async function runStep(story, step, entry, spec) {
  const cells = Object.fromEntries(
    SURFACES.map(surface => [surface, planCell(spec, surface, surfaceOptions)]),
  );
  const row = { story, step, verb: spec?.verb ?? null, mutates: Boolean(spec?.mutates), cells };
  if (!spec) return row;

  const outcomes = {};
  for (const surface of CALL_SURFACES) {
    if (cells[surface].status !== RUN) continue;
    const result = await callStep(surface, spec);
    outcomes[surface] = result.outcome;
    cells[surface] = result.cell;
  }
  const { mismatches, uncompared } = compareSurfaces(outcomes, cells, spec, hosts);
  for (const [surface, cause] of Object.entries(mismatches)) cells[surface] = cell(FAIL, cause);
  for (const surface of uncompared) {
    const note = 'not compared: no other surface reached the same orca instance';
    cells[surface] = cell(PASS, [cells[surface].cause, note].filter(Boolean).join('; '));
  }

  if (cells.web.status !== RUN) return row;
  const resolved = resolveTemplates(
    {
      screen: spec.screen ?? entry.screen,
      must: mustFor(registry[story], step, spec),
      actions: spec.web?.actions ?? [],
    },
    varsFor('web'),
  ).value;
  const [category, slug] = story.split('/');
  const shot = join(options.out, category, slug, `${step}.png`);
  const page = await visit(browser, {
    base: options.base,
    session,
    screen: resolved.screen,
    signedOut: spec.web?.signedOut,
    actions: resolved.actions,
    region: spec.web?.region,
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
  return row;
}

const noStepsRow = story => ({
  story,
  step: '(no steps)',
  verb: null,
  mutates: false,
  cells: Object.fromEntries(
    SURFACES.map(surface => [
      surface,
      NATIVE_SURFACES.includes(surface)
        ? planCell(null, surface)
        : cell(FAIL, 'story has no steps in journeys/steps.json'),
    ]),
  ),
});

try {
  if (needs('mcp')) mcp = await startMcp();
  if (needs('api')) {
    const openapi = readJson('ui/packages/app/openapi.json');
    api = await startApi({ base: options.base, session, openapi });
  }
  if (needs('web')) browser = await startWeb();
  await identifyHosts();

  for (const story of stories) {
    const entry = mapping.stories[story] ?? { steps: {} };
    const steps = registry[story]?.steps ?? [];
    const tier = tierOf(story);
    const storyRows = steps.length ? [] : [noStepsRow(story)];
    for (const step of steps) storyRows.push(await runStep(story, step, entry, entry.steps[step]));
    for (const row of storyRows)
      rows.push({ ...row, tier, cells: applyTier(row.cells, tier, gates) });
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
  hosts,
  startedAt: new Date().toISOString(),
};
mkdirSync(options.out, { recursive: true });
writeFileSync(join(options.out, 'matrix.json'), JSON.stringify({ meta, summary, rows }, null, 2));
writeFileSync(join(options.out, 'index.html'), renderReport({ meta, rows, summary }));

for (const [story, verdicts] of Object.entries(summary.verdicts)) {
  console.log(`${story}: ${SURFACES.map(surface => `${surface}=${verdicts[surface]}`).join(' ')}`);
}
for (const [label, list] of [
  ['FAIL', failures(rows)],
  ['WARN', warnings(rows)],
]) {
  for (const item of list)
    console.log(`${label} ${item.story} ${item.step} ${item.surface}: ${item.cause}`);
}
console.log(join(options.out, 'index.html'));
process.exit(exitCode(rows));
