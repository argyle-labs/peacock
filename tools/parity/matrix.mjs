export const SURFACES = ['cli', 'mcp', 'api', 'web', 'ios', 'android'];
export const CALL_SURFACES = ['cli', 'mcp', 'api'];
export const NATIVE_SURFACES = ['ios', 'android'];

// Cell statuses. Only `fail` fails the run; `skip` is a step that was not
// verified (a mutating step without --execute, or a surface left out).
export const PASS = 'pass';
export const FAIL = 'fail';
export const SKIP = 'skip';
export const NOT_APPLICABLE = 'n/a';
export const HANDOFF = 'handoff:web';
export const PENDING = 'pending';
export const RUN = 'run';

export const cell = (status, cause = '') => ({ status, cause });

export const at = (value, path) =>
  path
    ? String(path)
        .split('.')
        .reduce((node, key) => node?.[key], value)
    : value;

const placeholder = /\{([a-z][a-zA-Z]*)\}/g;

// Replaces `{name}` in every string of a value; names with no value are
// returned so the step fails instead of calling orca with a literal `{name}`.
export function resolveTemplates(value, vars) {
  const unresolved = new Set();
  const walk = node => {
    if (typeof node === 'string') {
      return node.replace(placeholder, (whole, name) => {
        if (vars[name] === undefined) {
          unresolved.add(name);
          return whole;
        }
        return String(vars[name]);
      });
    }
    if (Array.isArray(node)) return node.map(walk);
    if (node && typeof node === 'object') {
      return Object.fromEntries(Object.entries(node).map(([key, item]) => [key, walk(item)]));
    }
    return node;
  };
  return { value: walk(value), unresolved: [...unresolved] };
}

// What a surface does with a step before anything is called: a final cell, or `run`.
export function planCell(spec, surface, { execute = false, surfaces = SURFACES } = {}) {
  if (NATIVE_SURFACES.includes(surface)) return cell(PENDING, `${surface} client not built`);
  if (!spec) return cell(FAIL, 'no mapping in journeys/surfaces.json');
  if (spec.fixture) return cell(NOT_APPLICABLE, `fixture-only state: ${spec.fixture}`);
  if (spec.handoff?.includes(surface)) return cell(HANDOFF, 'signs in through the web form');
  if (spec.only && !spec.only.includes(surface)) {
    return cell(NOT_APPLICABLE, `${spec.only.join(', ')} only`);
  }
  if (surface !== 'web') {
    if (spec.missing) return cell(FAIL, `missing verb: ${spec.missing}`);
    if (!spec.verb) return cell(NOT_APPLICABLE, `UI interaction: ${spec.interaction}`);
  }
  if (!surfaces.includes(surface)) return cell(SKIP, 'surface not selected');
  if (spec.mutates && !execute) return cell(SKIP, 'mutates; runs only with --execute');
  return cell(RUN);
}

const kebab = key => key.replace(/_/g, '-').replace(/[A-Z]/g, char => `-${char.toLowerCase()}`);

// `system.info.detail {chartWidth: 4}` -> `system info detail --chart-width 4`.
// A step's `cli` argv replaces this when a flag takes an explicit value.
export function cliArgv(verb, args = {}, override) {
  if (override) return override;
  const flags = Object.entries(args).flatMap(([key, value]) => {
    if (value === null || value === undefined || value === false) return [];
    if (value === true) return [`--${kebab(key)}`];
    return [`--${kebab(key)}`, String(value)];
  });
  return [...verb.split('.'), ...flags];
}

// `system.info.detail` -> `systemInfoDetail`, the generated client's function.
export const sdkName = verb =>
  verb
    .split(/[._-]/)
    .map((part, index) => (index === 0 ? part : part[0].toUpperCase() + part.slice(1)))
    .join('');

const normalise = text => String(text).replace(/\s+/g, ' ').trim().toLowerCase();

export function missingText(pageText, expected) {
  const page = normalise(pageText);
  return expected.filter(text => !page.includes(normalise(text)));
}

// A surface's call outcome is `{ ok: true, data }` or `{ ok: false, cause, status?, error? }`.
export function evaluateCall(outcome, spec) {
  if (spec.expect) {
    if (outcome.ok) return cell(FAIL, `expected a ${spec.expect.status} error, got success`);
    if (outcome.status !== spec.expect.status) return cell(FAIL, outcome.cause);
    if (!normalise(outcome.error ?? '').includes(normalise(spec.expect.error))) {
      return cell(
        FAIL,
        `data mismatch: error "${outcome.error}", story expects "${spec.expect.error}"`,
      );
    }
    return cell(PASS);
  }
  if (!outcome.ok) return cell(FAIL, outcome.cause);
  const absent = (spec.shape ?? []).filter(path => at(outcome.data, path) === undefined);
  if (absent.length) return cell(FAIL, `shape: missing ${absent.join(', ')}`);
  if (spec.items && !Array.isArray(at(outcome.data, spec.items))) {
    return cell(FAIL, `shape: ${spec.items} is not a list`);
  }
  return cell(PASS);
}

// The structure compared across surfaces: the items' count and ids, or the
// top-level keys of a single object. Values are never compared, so live
// fields (timestamps, latency) do not count as a mismatch.
export function structureOf(data, spec) {
  if (spec.items) {
    const items = at(data, spec.items) ?? [];
    return {
      count: items.length,
      ids: spec.id ? items.map(item => String(at(item, spec.id))).sort() : null,
    };
  }
  return { keys: data && typeof data === 'object' ? Object.keys(data).sort() : [] };
}

const difference = (left, right) => left.filter(item => !right.includes(item));
const sample = items =>
  items.length > 3 ? `${items.slice(0, 3).join(', ')} +${items.length - 3}` : items.join(', ');

export function structureMismatch(surface, actual, reference, referenceSurface) {
  if ('keys' in reference) {
    const extra = difference(actual.keys, reference.keys);
    const absent = difference(reference.keys, actual.keys);
    if (!extra.length && !absent.length) return null;
    return `data mismatch: keys differ from ${referenceSurface} (only on ${surface}: ${sample(extra) || 'none'}; only on ${referenceSurface}: ${sample(absent) || 'none'})`;
  }
  if (actual.count !== reference.count) {
    return `data mismatch: ${surface} has ${actual.count} items, ${referenceSurface} has ${reference.count}`;
  }
  if (!reference.ids) return null;
  const extra = difference(actual.ids, reference.ids);
  const absent = difference(reference.ids, actual.ids);
  if (!extra.length && !absent.length) return null;
  return `data mismatch: ids differ from ${referenceSurface} (only on ${surface}: ${sample(extra) || 'none'}; only on ${referenceSurface}: ${sample(absent) || 'none'})`;
}

// Compares every passing surface against api (the one contract), or the first
// passing surface when api did not pass. Returns a cause per mismatching surface.
export function compareSurfaces(outcomes, cells, spec) {
  if (spec.expect) return {};
  const passing = CALL_SURFACES.filter(surface => cells[surface]?.status === PASS);
  if (passing.length < 2) return {};
  const reference = passing.includes('api') ? 'api' : passing[0];
  const expected = structureOf(outcomes[reference].data, spec);
  const mismatches = {};
  for (const surface of passing) {
    if (surface === reference) continue;
    const cause = structureMismatch(
      surface,
      structureOf(outcomes[surface].data, spec),
      expected,
      reference,
    );
    if (cause) mismatches[surface] = cause;
  }
  return mismatches;
}

// The values a web screen must show from a result: each `show` path read on
// every item (when the step lists items) or on the result itself.
export function shownValues(data, spec) {
  if (!spec.show?.length || data === undefined) return [];
  const rows = spec.items ? (at(data, spec.items) ?? []) : [data];
  const values = rows.flatMap(row => spec.show.map(path => at(row, path)));
  return [
    ...new Set(
      values
        .filter(value => typeof value === 'string' || typeof value === 'number')
        .map(String)
        .filter(value => value.trim()),
    ),
  ];
}

export function evaluateWeb(page, { screen, expected, signedOut, interaction, actions }) {
  if (page.error) return cell(FAIL, `web: ${page.error}`);
  if (page.notFound) return cell(FAIL, `missing screen: ${screen}`);
  if (!signedOut && page.path === '/signin' && screen !== '/signin') {
    return cell(FAIL, 'not signed in: the server rejected the session');
  }
  if (interaction && !actions?.length)
    return cell(SKIP, `interaction not scripted: ${interaction}`);
  const absent = missingText(page.text, expected);
  if (absent.length) return cell(FAIL, `missing on page: ${sample(absent)}`);
  return cell(PASS);
}

const settled = [PASS, NOT_APPLICABLE, HANDOFF];

// One story on one surface, from its steps' cells.
export function storyVerdict(cells) {
  const statuses = cells.map(entry => entry.status);
  if (statuses.includes(FAIL)) return FAIL;
  if (statuses.every(status => status === PENDING)) return PENDING;
  if (statuses.every(status => status === NOT_APPLICABLE)) return NOT_APPLICABLE;
  if (statuses.every(status => settled.includes(status))) {
    return statuses.includes(PASS) ? PASS : HANDOFF;
  }
  if (statuses.some(status => status === PASS || status === HANDOFF)) return 'partial';
  return SKIP;
}

export function summarise(rows) {
  const stories = [...new Set(rows.map(row => row.story))];
  const verdicts = Object.fromEntries(
    stories.map(story => {
      const steps = rows.filter(row => row.story === story);
      return [
        story,
        Object.fromEntries(
          SURFACES.map(surface => [surface, storyVerdict(steps.map(row => row.cells[surface]))]),
        ),
      ];
    }),
  );
  const counts = Object.fromEntries(
    SURFACES.map(surface => {
      const tally = {};
      for (const row of rows) {
        const { status } = row.cells[surface];
        tally[status] = (tally[status] ?? 0) + 1;
      }
      return [surface, tally];
    }),
  );
  return { verdicts, counts };
}

export const failures = rows =>
  rows.flatMap(row =>
    SURFACES.filter(surface => row.cells[surface].status === FAIL).map(surface => ({
      story: row.story,
      step: row.step,
      surface,
      cause: row.cells[surface].cause,
    })),
  );

export const exitCode = rows => (failures(rows).length ? 1 : 0);
