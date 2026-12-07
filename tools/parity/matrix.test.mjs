import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';
import { loadSteps, repoRoot } from '../journeys/registry.mjs';
import {
  FAIL,
  HANDOFF,
  NOT_APPLICABLE,
  PASS,
  PENDING,
  RUN,
  SKIP,
  SURFACES,
  cell,
  cliArgv,
  compareSurfaces,
  evaluateCall,
  evaluateWeb,
  exitCode,
  failures,
  missingText,
  planCell,
  resolveTemplates,
  sdkName,
  shownValues,
  storyVerdict,
  structureOf,
  summarise,
} from './matrix.mjs';
import { renderReport } from './report.mjs';

const roster = { verb: 'system.list', items: 'members', id: 'id', show: ['hostname'] };
const members = (...ids) => ({ members: ids.map(id => ({ id, hostname: `host-${id}` })) });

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

it('runs a web-only step on web alone', () => {
  const signUp = { only: ['web'], handoff: ['cli', 'mcp'], mutates: true };
  assert.equal(planCell(signUp, 'api').status, NOT_APPLICABLE);
  assert.equal(planCell(signUp, 'cli').status, HANDOFF);
  assert.equal(planCell(signUp, 'web', { execute: true }).status, RUN);
});

it('marks fixture-only states and UI interactions as not applicable', () => {
  assert.equal(planCell({ fixture: 'offline' }, 'api').status, NOT_APPLICABLE);
  assert.equal(planCell({ interaction: 'select two' }, 'mcp').status, NOT_APPLICABLE);
  assert.equal(planCell({ interaction: 'select two' }, 'web').status, RUN);
});

it('fails a step with no mapping', () => {
  assert.equal(planCell(undefined, 'cli').status, FAIL);
});

it('skips a surface left out of --surfaces', () => {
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

it('names the generated client function for a verb', () => {
  assert.equal(sdkName('system.info.detail'), 'systemInfoDetail');
  assert.equal(sdkName('auth.signup.status'), 'authSignupStatus');
  assert.equal(sdkName('system.disk_usage'), 'systemDiskUsage');
});

it('resolves templates and reports names with no value', () => {
  assert.deepEqual(
    resolveTemplates({ id: '{target}', list: ['x-{run}'] }, { target: 't', run: 1 }),
    {
      value: { id: 't', list: ['x-1'] },
      unresolved: [],
    },
  );
  assert.deepEqual(resolveTemplates({ key: '{notification}' }, {}).unresolved, ['notification']);
});

it('passes a call with the expected shape and fails one without', () => {
  assert.equal(evaluateCall({ ok: true, data: members('a') }, roster).status, PASS);
  assert.deepEqual(
    evaluateCall({ ok: true, data: { total: 1 } }, roster),
    cell(FAIL, 'shape: members is not a list'),
  );
  assert.deepEqual(
    evaluateCall({ ok: true, data: { host: {} } }, { shape: ['host.hostname'] }),
    cell(FAIL, 'shape: missing host.hostname'),
  );
  assert.deepEqual(
    evaluateCall({ ok: false, cause: 'missing verb on cli' }, roster),
    cell(FAIL, 'missing verb on cli'),
  );
});

it('checks an expected error by status and message', () => {
  const wrong = { expect: { status: 401, error: 'invalid username or password' } };
  const refused = message => ({
    ok: false,
    status: 401,
    error: message,
    cause: `api 401: ${message}`,
  });
  assert.equal(evaluateCall(refused('Invalid username or password'), wrong).status, PASS);
  assert.deepEqual(
    evaluateCall(refused('invalid credentials'), wrong),
    cell(
      FAIL,
      'data mismatch: error "invalid credentials", story expects "invalid username or password"',
    ),
  );
  assert.equal(evaluateCall({ ok: true, data: {} }, wrong).status, FAIL);
});

it('reduces a result to its count and ids, or its keys', () => {
  assert.deepEqual(structureOf(members('b', 'a'), roster), { count: 2, ids: ['a', 'b'] });
  assert.deepEqual(structureOf({ points: [1, 2] }, { items: 'points' }), { count: 2, ids: null });
  assert.deepEqual(structureOf({ host: {}, at: 1 }, {}), { keys: ['at', 'host'] });
});

const passed = surfaces => Object.fromEntries(surfaces.map(surface => [surface, cell(PASS)]));

it('agrees when every surface returns the same items in any order', () => {
  const outcomes = {
    cli: { ok: true, data: members('a', 'b') },
    mcp: { ok: true, data: members('b', 'a') },
    api: { ok: true, data: members('a', 'b') },
  };
  assert.deepEqual(compareSurfaces(outcomes, passed(['cli', 'mcp', 'api']), roster), {});
});

it('blames the surface that differs from api', () => {
  const outcomes = {
    cli: { ok: true, data: members('a') },
    mcp: { ok: true, data: members('a', 'c') },
    api: { ok: true, data: members('a', 'b') },
  };
  assert.deepEqual(compareSurfaces(outcomes, passed(['cli', 'mcp', 'api']), roster), {
    cli: 'data mismatch: cli has 1 items, api has 2',
    mcp: 'data mismatch: ids differ from api (only on mcp: c; only on api: b)',
  });
});

it('compares against the first passing surface when api did not pass', () => {
  const outcomes = { cli: { ok: true, data: { a: 1 } }, mcp: { ok: true, data: { a: 1, b: 2 } } };
  const cells = { ...passed(['cli', 'mcp']), api: cell(FAIL, '401') };
  assert.deepEqual(compareSurfaces(outcomes, cells, {}), {
    mcp: 'data mismatch: keys differ from cli (only on mcp: b; only on cli: none)',
  });
});

it('does not compare a single passing surface or an expected error', () => {
  assert.deepEqual(compareSurfaces({ api: { ok: true, data: {} } }, passed(['api']), {}), {});
  assert.deepEqual(compareSurfaces({}, passed(['cli', 'api']), { expect: { status: 401 } }), {});
});

it('collects the values a screen must show from the api result', () => {
  const data = {
    members: [{ hostname: 'mint', version: '1.0' }, { hostname: 'thor' }, { hostname: 'mint' }],
  };
  assert.deepEqual(shownValues(data, { items: 'members', show: ['hostname', 'version'] }), [
    'mint',
    '1.0',
    'thor',
  ]);
  assert.deepEqual(shownValues({ host: { hostname: 'mint' } }, { show: ['host.hostname'] }), [
    'mint',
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
  const page = { path: '/systems', text: 'Systems mint' };
  const base = { screen: '/systems', expected: ['Systems', 'mint'] };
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
    evaluateWeb(page, { ...base, expected: ['thor'] }),
    cell(FAIL, 'missing on page: thor'),
  );
  assert.deepEqual(evaluateWeb({ error: 'timeout' }, base), cell(FAIL, 'web: timeout'));
});

it('rolls step cells up to a story verdict', () => {
  const of = (...statuses) => statuses.map(status => cell(status));
  assert.equal(storyVerdict(of(PASS, NOT_APPLICABLE, HANDOFF)), PASS);
  assert.equal(storyVerdict(of(HANDOFF, NOT_APPLICABLE)), HANDOFF);
  assert.equal(storyVerdict(of(PASS, FAIL)), FAIL);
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

it('summarises verdicts and counts, lists failures and sets the exit code', () => {
  const rows = [
    row('a/one', 'x', [PASS, PASS, PASS, FAIL]),
    row('a/one', 'y', [PASS, PASS, PASS, PASS]),
  ];
  const { verdicts, counts } = summarise(rows);
  assert.deepEqual(verdicts['a/one'], {
    cli: PASS,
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
  assert.equal(exitCode(rows), 1);
  assert.equal(exitCode(rows.slice(1)), 0);
});

it('renders every story, step, surface and screenshot in the report', () => {
  const rows = [
    {
      ...row('a/one', 'x', [PASS, PASS, PASS, FAIL]),
      verb: 'system.list',
      screenshot: 'a/one/x.png',
    },
  ];
  const html = renderReport({
    meta: { base: 'https://orca', target: 'mint', execute: false, startedAt: 'now' },
    rows,
    summary: summarise(rows),
  });
  for (const text of ['a/one', 'system.list', 'a/one/x.png', 'web cause', 'android', 'read-only']) {
    assert.ok(html.includes(text), text);
  }
});

it('maps every registered step in journeys/surfaces.json', () => {
  const mapping = JSON.parse(readFileSync(join(repoRoot, 'journeys', 'surfaces.json'), 'utf8'));
  for (const [story, { steps }] of Object.entries(loadSteps())) {
    for (const step of steps) assert.ok(mapping.stories[story]?.steps?.[step], `${story} ${step}`);
  }
  for (const [story, { steps }] of Object.entries(mapping.stories)) {
    for (const [step, spec] of Object.entries(steps)) {
      const kinds = [spec.verb, spec.fixture, spec.interaction, spec.missing, spec.only].filter(
        Boolean,
      );
      assert.ok(
        kinds.length,
        `${story} ${step} names a verb, fixture, interaction, missing verb or surface`,
      );
    }
  }
});
