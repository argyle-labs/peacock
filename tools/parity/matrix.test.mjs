import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';
import { loadSteps, repoRoot } from '../journeys/registry.mjs';
import {
  BUILTIN_VARS,
  FAIL,
  HANDOFF,
  NOT_APPLICABLE,
  PASS,
  PENDING,
  RUN,
  SKIP,
  SURFACES,
  WARN,
  applyTier,
  cell,
  cliArgv,
  compareSurfaces,
  evaluateCall,
  evaluateWeb,
  exitCode,
  failures,
  missingText,
  mustFor,
  operationOf,
  placeholders,
  planCell,
  requestOptions,
  resolveTemplates,
  sdkName,
  shownValues,
  storyVerdict,
  structureOf,
  summarise,
  warnings,
} from './matrix.mjs';
import { renderReport } from './report.mjs';

const roster = {
  verb: 'system.list',
  items: 'members',
  id: 'id',
  shape: ['members'],
  show: ['hostname'],
};
const members = (...ids) => ({ members: ids.map(id => ({ id, hostname: `host-${id}` })) });
const ok = data => ({ ok: true, data });

it('runs a read-only step on every built surface and leaves native surfaces pending', () => {
  for (const surface of ['cli', 'mcp', 'api', 'web']) {
    assert.equal(planCell(roster, surface).status, RUN);
  }
  assert.equal(planCell(roster, 'ios').status, PENDING);
  assert.equal(planCell(roster, 'android').status, PENDING);
});

it('skips a mutating step unless --execute', () => {
  const restart = { verb: 'system.update', mutates: true };
  assert.deepEqual(planCell(restart, 'api'), cell(SKIP, 'mutates; runs only with --execute'));
  assert.equal(planCell(restart, 'api', { execute: true }).status, RUN);
});

it('skips a step that uses the sign-in throttle unless --execute', () => {
  const wrong = { only: ['web'], handoff: ['cli', 'mcp'], throttled: true };
  assert.deepEqual(
    planCell(wrong, 'web'),
    cell(SKIP, "uses orca's per-IP sign-in throttle; runs only with --execute"),
  );
  assert.equal(planCell(wrong, 'web', { execute: true }).status, RUN);
  assert.equal(planCell(wrong, 'api', { execute: true }).status, NOT_APPLICABLE);
  assert.equal(planCell(wrong, 'cli', { execute: true }).status, HANDOFF);
});

it('fails a missing verb on the call surfaces, even when the step mutates', () => {
  const step = { mutates: true, missing: 'system.restart' };
  assert.deepEqual(planCell(step, 'cli'), cell(FAIL, 'missing verb: system.restart'));
  assert.equal(planCell(step, 'web').status, SKIP);
});

it('hands sign-in off to the web form on cli and mcp', () => {
  const signIn = { verb: 'auth.me', handoff: ['cli', 'mcp'] };
  assert.equal(planCell(signIn, 'cli').status, HANDOFF);
  assert.equal(planCell(signIn, 'mcp').status, HANDOFF);
  assert.equal(planCell(signIn, 'api').status, RUN);
});

it('marks fixture-only states and UI interactions as not applicable', () => {
  assert.equal(planCell({ fixture: 'offline' }, 'api').status, NOT_APPLICABLE);
  assert.equal(planCell({ interaction: 'select two' }, 'mcp').status, NOT_APPLICABLE);
  assert.equal(planCell({ interaction: 'select two' }, 'web').status, RUN);
});

it('fails a step with no mapping and skips a surface left out', () => {
  assert.equal(planCell(undefined, 'cli').status, FAIL);
  assert.equal(planCell(roster, 'web', { surfaces: ['cli'] }).status, SKIP);
});

it('maps a verb and its args to CLI subcommands and flags', () => {
  assert.deepEqual(cliArgv('system.info.detail', { chartWidth: 4, dry_run: true, off: false }), [
    'system',
    'info',
    'detail',
    '--chart-width',
    '4',
    '--dry-run',
  ]);
  assert.deepEqual(
    cliArgv('container.list', { all: true }, ['container', 'list', '--all', 'true']),
    ['container', 'list', '--all', 'true'],
  );
});

it('names the operation and generated client function for a verb', () => {
  assert.equal(sdkName('system.info.detail'), 'systemInfoDetail');
  assert.equal(sdkName('auth.signup.status'), 'authSignupStatus');
  assert.equal(sdkName('system.disk_usage'), 'systemDiskUsage');
});

const openapi = {
  paths: {
    '/api/auth/web/me': { get: { operationId: 'authMe' } },
    '/api/v1/system.update': { post: { operationId: 'systemUpdate' } },
  },
};

it('takes the HTTP method from the OpenAPI spec', () => {
  assert.deepEqual(operationOf(openapi, 'auth.me'), {
    method: 'get',
    path: '/api/auth/web/me',
    operationId: 'authMe',
  });
  assert.equal(operationOf(openapi, 'system.update').method, 'post');
  assert.equal(operationOf(openapi, 'system.restart'), null);
});

it('sends a GET no body, and a dry run in the query as well as the body', () => {
  assert.deepEqual(requestOptions('get', {}), {});
  assert.deepEqual(requestOptions('get', { limit: 5 }), { query: { limit: 5 } });
  assert.deepEqual(requestOptions('post', {}), { body: {} });
  assert.deepEqual(requestOptions('post', { id: 'm', dryRun: true }), {
    body: { id: 'm', dryRun: true },
    query: { dryRun: true },
  });
});

it('resolves templates, reports names with no value and lists placeholders', () => {
  assert.deepEqual(
    resolveTemplates({ id: '{target}', list: ['x-{run}'] }, { target: 't', run: 1 }),
    {
      value: { id: 't', list: ['x-1'] },
      unresolved: [],
    },
  );
  assert.deepEqual(resolveTemplates({ key: '{probe}', n: 3 }, {}), {
    value: { key: '{probe}', n: 3 },
    unresolved: ['probe'],
  });
  assert.deepEqual(placeholders({ a: '{target}', b: ['{run}-{probe}'], c: 1 }), [
    'target',
    'run',
    'probe',
  ]);
});

it('takes must from the registry unless the mapping overrides it', () => {
  const entry = { content: { roster: { must: ['node-1', 'Systems'] } } };
  assert.deepEqual(mustFor(entry, 'roster', {}), ['node-1', 'Systems']);
  assert.deepEqual(mustFor(entry, 'roster', { must: ['Systems'] }), ['Systems']);
  assert.deepEqual(mustFor(entry, 'other', {}), []);
});

it('passes a call with the expected shape and fails one without', () => {
  assert.deepEqual(evaluateCall(ok(members('a')), roster), cell(PASS));
  assert.deepEqual(evaluateCall(ok({ total: 1 }), roster), cell(FAIL, 'shape: missing members'));
  assert.deepEqual(
    evaluateCall(ok({ members: {} }), roster),
    cell(FAIL, 'shape: members is not a list'),
  );
  assert.deepEqual(
    evaluateCall({ ok: false, cause: 'missing verb on cli' }, roster),
    cell(FAIL, 'missing verb on cli'),
  );
});

it('fails a list in which any item has no id', () => {
  const data = { members: [{ id: 'a' }, { hostname: 'b' }, { id: null }] };
  assert.deepEqual(evaluateCall(ok(data), roster), cell(FAIL, 'shape: 2 of 3 members have no id'));
});

it('records an empty list as vacuous, and fails it when the step needs items', () => {
  assert.deepEqual(
    evaluateCall(ok({ members: [] }), roster),
    cell(PASS, 'vacuous: members is empty, so nothing was compared'),
  );
  assert.deepEqual(
    evaluateCall(ok({ members: [] }), { ...roster, nonEmpty: true }),
    cell(FAIL, 'vacuous: members is empty'),
  );
});

it('asserts exact values, such as the dry-run marker', () => {
  const plan = { shape: ['applied'], equals: { applied: null } };
  assert.deepEqual(evaluateCall(ok({ applied: null }), plan), cell(PASS));
  assert.deepEqual(
    evaluateCall(ok({ applied: { version: '1' } }), plan),
    cell(FAIL, 'data mismatch: applied is {"version":"1"}, expected null'),
  );
  assert.deepEqual(
    evaluateCall(ok({ notification: { state: 'active' } }), {
      equals: { 'notification.state': 'dismissed' },
    }),
    cell(FAIL, 'data mismatch: notification.state is "active", expected "dismissed"'),
  );
});

it('reduces a result to its count and ids, or its keys', () => {
  assert.deepEqual(structureOf(members('b', 'a'), roster), { count: 2, ids: ['a', 'b'] });
  assert.deepEqual(structureOf({ points: [1, 2] }, { items: 'points' }), { count: 2, ids: null });
  assert.deepEqual(structureOf({ host: {}, at: 1 }, {}), { keys: ['at', 'host'] });
});

const passed = surfaces => Object.fromEntries(surfaces.map(surface => [surface, cell(PASS)]));
const sameHost = { cli: 'm', mcp: 'm', api: 'm' };

it('agrees when every surface returns the same items in any order', () => {
  const outcomes = {
    cli: ok(members('a', 'b')),
    mcp: ok(members('b', 'a')),
    api: ok(members('a', 'b')),
  };
  assert.deepEqual(compareSurfaces(outcomes, passed(['cli', 'mcp', 'api']), roster, sameHost), {
    mismatches: {},
    uncompared: [],
  });
});

it('blames the surface that differs from api', () => {
  const outcomes = {
    cli: ok(members('a')),
    mcp: ok(members('a', 'c')),
    api: ok(members('a', 'b')),
  };
  assert.deepEqual(
    compareSurfaces(outcomes, passed(['cli', 'mcp', 'api']), roster, sameHost).mismatches,
    {
      cli: 'data mismatch: cli has 1 items, api has 2',
      mcp: 'data mismatch: ids differ from api (only on mcp: c; only on api: b)',
    },
  );
});

it('compares against the first passing surface when api did not pass', () => {
  const outcomes = { cli: ok({ a: 1 }), mcp: ok({ a: 1, b: 2 }) };
  const cells = { ...passed(['cli', 'mcp']), api: cell(FAIL, '401') };
  assert.deepEqual(compareSurfaces(outcomes, cells, {}, sameHost).mismatches, {
    mcp: 'data mismatch: keys differ from cli (only on mcp: b; only on cli: none)',
  });
});

it('never compares surfaces served by different or unknown hosts', () => {
  const outcomes = { cli: ok(members('a')), mcp: ok(members('a')), api: ok(members('z')) };
  const cells = passed(['cli', 'mcp', 'api']);
  assert.deepEqual(compareSurfaces(outcomes, cells, roster, { cli: 'm', mcp: 'm', api: 'other' }), {
    mismatches: {},
    uncompared: ['api'],
  });
  assert.deepEqual(compareSurfaces(outcomes, cells, roster, {}), {
    mismatches: {},
    uncompared: ['cli', 'mcp', 'api'],
  });
});

it('compares nothing when a single surface passed', () => {
  assert.deepEqual(compareSurfaces({ api: ok({}) }, passed(['api']), {}, sameHost), {
    mismatches: {},
    uncompared: [],
  });
});

it('collects the values a screen must show from the api result', () => {
  const data = {
    members: [{ hostname: 'laptop-1', version: '1.0' }, { hostname: 'node-2' }, { hostname: 'laptop-1' }],
  };
  assert.deepEqual(shownValues(data, { items: 'members', show: ['hostname', 'version'] }), [
    'laptop-1',
    '1.0',
    'node-2',
  ]);
  assert.deepEqual(shownValues({ host: { hostname: 'laptop-1' } }, { show: ['host.hostname'] }), [
    'laptop-1',
  ]);
  assert.deepEqual(shownValues(undefined, roster), []);
});

it('matches page text case-insensitively with whitespace collapsed', () => {
  assert.deepEqual(
    missingText('Sign  in\nto orca\nNo account? Create one.', [
      'sign in',
      'Create one',
      'Username',
    ]),
    ['Username'],
  );
});

it('judges a web step: missing screen, session, interaction, content', () => {
  const page = { path: '/systems', text: 'Systems laptop-1' };
  const base = { screen: '/systems', expected: ['Systems', 'laptop-1'] };
  assert.equal(evaluateWeb(page, base).status, PASS);
  assert.deepEqual(
    evaluateWeb({ ...page, notFound: true }, base),
    cell(FAIL, 'missing screen: /systems'),
  );
  assert.deepEqual(
    evaluateWeb({ path: '/signin', text: 'Sign in' }, base),
    cell(FAIL, 'not signed in: the server rejected the session'),
  );
  assert.equal(evaluateWeb(page, { ...base, interaction: 'select two' }).status, SKIP);
  assert.deepEqual(
    evaluateWeb(page, { ...base, expected: ['node-2'] }),
    cell(FAIL, 'missing on page: node-2'),
  );
  assert.deepEqual(evaluateWeb({ error: 'timeout' }, base), cell(FAIL, 'web: timeout'));
});

it('fails only mvp stories; later tiers warn unless gated to fail', () => {
  const cells = { cli: cell(FAIL, 'missing verb: x'), api: cell(PASS) };
  assert.deepEqual(applyTier(cells, 'mvp'), cells);
  assert.deepEqual(applyTier(cells, 'post-mvp'), {
    cli: cell(WARN, 'post-mvp: missing verb: x'),
    api: cell(PASS),
  });
  assert.deepEqual(applyTier(cells, '1.0', { storySurfaces: 'fail' }), cells);
});

it('rolls step cells up to a story verdict', () => {
  const of = (...statuses) => statuses.map(status => cell(status));
  assert.equal(storyVerdict(of(PASS, NOT_APPLICABLE, HANDOFF)), PASS);
  assert.equal(storyVerdict(of(HANDOFF, NOT_APPLICABLE)), HANDOFF);
  assert.equal(storyVerdict(of(PASS, FAIL, WARN)), FAIL);
  assert.equal(storyVerdict(of(PASS, WARN)), WARN);
  assert.equal(storyVerdict(of(PASS, SKIP)), 'partial');
  assert.equal(storyVerdict(of(SKIP, NOT_APPLICABLE)), SKIP);
  assert.equal(storyVerdict(of(PENDING, PENDING)), PENDING);
  assert.equal(storyVerdict(of(NOT_APPLICABLE)), NOT_APPLICABLE);
});

const row = (story, step, statuses) => ({
  story,
  step,
  cells: Object.fromEntries(
    SURFACES.map((surface, index) => [
      surface,
      cell(statuses[index] ?? PENDING, `${surface} cause`),
    ]),
  ),
});

it('summarises verdicts and counts, lists failures and warnings, and sets the exit code', () => {
  const rows = [
    row('a/one', 'x', [PASS, PASS, PASS, FAIL]),
    row('a/one', 'y', [WARN, PASS, PASS, PASS]),
  ];
  const { verdicts, counts } = summarise(rows);
  assert.deepEqual(verdicts['a/one'], {
    cli: WARN,
    mcp: PASS,
    api: PASS,
    web: FAIL,
    ios: PENDING,
    android: PENDING,
  });
  assert.deepEqual(counts.web, { [PASS]: 1, [FAIL]: 1 });
  assert.deepEqual(failures(rows), [
    { story: 'a/one', step: 'x', surface: 'web', cause: 'web cause' },
  ]);
  assert.deepEqual(warnings(rows), [
    { story: 'a/one', step: 'y', surface: 'cli', cause: 'cli cause' },
  ]);
  assert.equal(exitCode(rows), 1);
  assert.equal(exitCode(rows.slice(1)), 0);
});

it('renders every story, step, surface, screenshot and warning in the report', () => {
  const rows = [
    {
      ...row('a/one', 'x', [PASS, PASS, WARN, FAIL]),
      verb: 'system.list',
      tier: 'mvp',
      screenshot: 'a/one/x.png',
    },
  ];
  const html = renderReport({
    meta: { base: 'https://orca', target: 'laptop-1', execute: false, startedAt: 'now' },
    rows,
    summary: summarise(rows),
  });
  for (const text of [
    'Story-surface check',
    'a/one',
    'system.list',
    'a/one/x.png',
    'web cause',
    'api cause',
    'android',
    'read-only',
  ]) {
    assert.ok(html.includes(text), text);
  }
});

const mapping = JSON.parse(readFileSync(join(import.meta.dirname, 'surfaces.json'), 'utf8'));
const registry = loadSteps();
const mappedSteps = Object.entries(mapping.stories).flatMap(([story, entry]) =>
  Object.entries(entry.steps).map(([step, spec]) => ({ story, step, spec, entry })),
);

it('maps every registered step, and only registered steps', () => {
  for (const [story, { steps }] of Object.entries(registry)) {
    for (const step of steps)
      assert.ok(mapping.stories[story]?.steps?.[step], `${story} ${step} has no mapping`);
  }
  for (const { story, step } of mappedSteps) {
    assert.ok(
      registry[story]?.steps.includes(step),
      `${story} ${step} is not in journeys/steps.json`,
    );
  }
});

it('gives every mapped step a kind, and every verb a shape', () => {
  for (const { story, step, spec } of mappedSteps) {
    const kinds = [spec.verb, spec.fixture, spec.interaction, spec.missing, spec.only].filter(
      Boolean,
    );
    assert.ok(
      kinds.length,
      `${story} ${step} names a verb, fixture, interaction, missing verb or surface`,
    );
    if (spec.verb) assert.ok(spec.shape?.length, `${story} ${step} has no shape`);
    if (spec.setup) assert.ok(spec.setup.verb, `${story} ${step} setup has no verb`);
  }
});

it('uses only template names every surface can resolve', () => {
  for (const [story, entry] of Object.entries(mapping.stories)) {
    for (const name of placeholders(entry.screen)) {
      assert.ok(BUILTIN_VARS.includes(name), `${story} screen uses {${name}}`);
    }
  }
  for (const { story, step, spec } of mappedSteps) {
    for (const name of placeholders(spec)) {
      assert.ok(BUILTIN_VARS.includes(name), `${story} ${step} uses {${name}}`);
    }
  }
});

it('checks some text on every web step it runs', () => {
  for (const { story, step, spec } of mappedSteps) {
    const unscripted = spec.interaction && !spec.web?.actions?.length;
    if (spec.fixture || unscripted || spec.only?.includes('web') === false) continue;
    const texts = [...mustFor(registry[story], step, spec), ...(spec.show ?? [])];
    assert.ok(texts.length, `${story} ${step} checks nothing on web`);
  }
});
