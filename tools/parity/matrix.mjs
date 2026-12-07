export const SURFACES = ['cli', 'mcp', 'api', 'web', 'ios', 'android'];
export const CALL_SURFACES = ['cli', 'mcp', 'api'];
export const NATIVE_SURFACES = ['ios', 'android'];

// Cell statuses. Only `fail` fails the run: a story below mvp reports its
// failures as `warn`. `skip` is a step that was not verified (a mutating or
// throttled step without --execute, or a surface left out).
export const PASS = 'pass';
export const FAIL = 'fail';
export const WARN = 'warn';
export const SKIP = 'skip';
export const NOT_APPLICABLE = 'n/a';
export const HANDOFF = 'handoff:web';
export const PENDING = 'pending';
export const RUN = 'run';

// Template names every step can use: the target system's id, the run's id and,
// per surface, a probe key no real record has.
export const BUILTIN_VARS = ['target', 'run', 'probe'];

export const cell = (status, cause = '') => ({ status, cause });

export const at = (value, path) =>
  path
    ? String(path)
        .split('.')
        .reduce((node, key) => node?.[key], value)
    : value;

const placeholder = /\{([a-z][a-zA-Z]*)\}/g;

export function placeholders(value) {
  if (typeof value === 'string') return [...value.matchAll(placeholder)].map(match => match[1]);
  if (Array.isArray(value)) return value.flatMap(placeholders);
  if (value && typeof value === 'object') return Object.values(value).flatMap(placeholders);
  return [];
}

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
  if (!spec) return cell(FAIL, 'no mapping in tools/parity/surfaces.json');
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
  if (spec.throttled && !execute) {
    return cell(SKIP, "uses orca's per-IP sign-in throttle; runs only with --execute");
  }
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

// `system.info.detail` -> `systemInfoDetail`, the operationId and the
// generated client's function.
export const sdkName = verb =>
  verb
    .split(/[._-]/)
    .map((part, index) => (index === 0 ? part : part[0].toUpperCase() + part.slice(1)))
    .join('');

export function operationOf(openapi, verb) {
  const operationId = sdkName(verb);
  for (const [path, methods] of Object.entries(openapi.paths ?? {})) {
    for (const [method, operation] of Object.entries(methods)) {
      if (operation?.operationId === operationId) return { method, path, operationId };
    }
  }
  return null;
}

// `dryRun` also goes in the query, where every mutating verb accepts it, so a
// preview never depends on the body schema naming the field.
export function requestOptions(method, args) {
  const options = {};
  const hasArgs = Object.keys(args).length > 0;
  if (method === 'get') {
    if (hasArgs) options.query = args;
    return options;
  }
  options.body = args;
  if (args.dryRun !== undefined) options.query = { dryRun: args.dryRun };
  return options;
}

// The texts a step's web screen must show: the registry's `must`, unless the
// mapping overrides it because the registry's texts are fixture values.
export const mustFor = (entry, step, spec) => spec?.must ?? entry?.content?.[step]?.must ?? [];

const normalise = text => String(text).replace(/\s+/g, ' ').trim().toLowerCase();

export function missingText(pageText, expected) {
  const page = normalise(pageText);
  return expected.filter(text => !page.includes(normalise(text)));
}

const sample = items =>
  items.length > 3 ? `${items.slice(0, 3).join(', ')} +${items.length - 3}` : items.join(', ');

// A surface's call outcome is `{ ok: true, data }` or `{ ok: false, cause }`.
// `spec.equals` must already have its templates resolved.
export function evaluateCall(outcome, spec) {
  if (!outcome.ok) return cell(FAIL, outcome.cause);
  const absent = (spec.shape ?? []).filter(path => at(outcome.data, path) === undefined);
  if (absent.length) return cell(FAIL, `shape: missing ${absent.join(', ')}`);
  for (const [path, expected] of Object.entries(spec.equals ?? {})) {
    const actual = at(outcome.data, path);
    if (actual !== expected) {
      return cell(
        FAIL,
        `data mismatch: ${path} is ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`,
      );
    }
  }
  if (!spec.items) return cell(PASS);
  const items = at(outcome.data, spec.items);
  if (!Array.isArray(items)) return cell(FAIL, `shape: ${spec.items} is not a list`);
  if (spec.id) {
    const unnamed = items.filter(
      item => at(item, spec.id) === undefined || at(item, spec.id) === null,
    );
    if (unnamed.length) {
      return cell(
        FAIL,
        `shape: ${unnamed.length} of ${items.length} ${spec.items} have no ${spec.id}`,
      );
    }
  }
  if (!items.length) {
    return spec.nonEmpty
      ? cell(FAIL, `vacuous: ${spec.items} is empty`)
      : cell(PASS, `vacuous: ${spec.items} is empty, so nothing was compared`);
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

// Compares passing surfaces only with surfaces served by the same orca
// instance (`hosts`: surface -> machine id); a surface whose instance is
// unknown is compared with nothing. Within a group the reference is api (the
// one contract), else the group's first surface. Returns a mismatch cause per
// surface, and the surfaces left uncompared while others passed.
export function compareSurfaces(outcomes, cells, spec, hosts = {}) {
  const passing = CALL_SURFACES.filter(surface => cells[surface]?.status === PASS);
  const groups = new Map();
  for (const surface of passing) {
    const host = hosts[surface] ?? `unknown:${surface}`;
    groups.set(host, [...(groups.get(host) ?? []), surface]);
  }
  const mismatches = {};
  const uncompared = [];
  for (const group of groups.values()) {
    if (group.length < 2) {
      if (passing.length > 1) uncompared.push(...group);
      continue;
    }
    const reference = group.includes('api') ? 'api' : group[0];
    const expected = structureOf(outcomes[reference].data, spec);
    for (const surface of group) {
      if (surface === reference) continue;
      const cause = structureMismatch(
        surface,
        structureOf(outcomes[surface].data, spec),
        expected,
        reference,
      );
      if (cause) mismatches[surface] = cause;
    }
  }
  return { mismatches, uncompared };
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

// Only mvp stories fail; a later tier's failures warn, unless `journeys/gates.json`
// sets `storySurfaces` to `fail`.
export function applyTier(cells, tier, gates = {}) {
  if (tier === 'mvp' || gates.storySurfaces === 'fail') return cells;
  return Object.fromEntries(
    Object.entries(cells).map(([surface, entry]) => [
      surface,
      entry.status === FAIL ? cell(WARN, `${tier ?? 'no tier'}: ${entry.cause}`) : entry,
    ]),
  );
}

const settled = [PASS, NOT_APPLICABLE, HANDOFF];

// One story on one surface, from its steps' cells.
export function storyVerdict(cells) {
  const statuses = cells.map(entry => entry.status);
  if (statuses.includes(FAIL)) return FAIL;
  if (statuses.includes(WARN)) return WARN;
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

const cellsWith = status => rows =>
  rows.flatMap(row =>
    SURFACES.filter(surface => row.cells[surface].status === status).map(surface => ({
      story: row.story,
      step: row.step,
      surface,
      cause: row.cells[surface].cause,
    })),
  );

export const failures = cellsWith(FAIL);
export const warnings = cellsWith(WARN);

export const exitCode = rows => (failures(rows).length ? 1 : 0);
