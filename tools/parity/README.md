# Story-surface check

Runs every user story against the live system on every surface and reports a story × step × surface matrix. The journeys (`tools/journeys`) prove the clients render the stories from fixtures; the story-surface check proves the live orca serves each story through the CLI, MCP, the REST API and the web UI, with the same data on each. It is not the cross-platform `PARITY.md` report of [the journey pattern](../journey-pattern/PATTERN.md).

```sh
npm run story-surfaces                                    # from ui/: read-only, against https://orca.scottkey.me
npm run story-surfaces -- --base http://127.0.0.1:12000   # this host's daemon
npm run story-surfaces -- --story systems/see-systems --surfaces cli,api
npm run story-surfaces -- --execute                       # also runs the steps that change state or use a throttle
```

The api and web surfaces authenticate with the operator's CLI session (`$ORCA_HOME/session`, default `~/.orca/session`), which is valid only on the orca instance that issued it. The session is read only when api or web is selected, and is sent only over https or plain http to `localhost`, `127.0.0.1` or `[::1]`.

It writes `tools/parity/out/matrix.json`, `index.html` and a screenshot per web step at `tools/parity/out/<category>/<story>/<step>.png` (`--out` changes the directory), and exits non-zero on any failing cell.

## Mapping

`tools/parity/surfaces.json` maps each step of `journeys/steps.json` to what it exercises. `matrix.test.mjs` checks that every registered step is mapped and nothing else is, that every verb has a `shape`, and that every `{name}` is one the runner provides. `node tools/journey-pattern/check.mjs stories` reports an unmapped step, or a mapped step that is not registered, as a story problem, so a story PR adds its steps here alongside `journeys/steps.json`.

| Field | Meaning |
| --- | --- |
| `verb`, `args` | the orca verb and its arguments. `{target}` is the `target` system's id, `{run}` the run's id and `{probe}` a key unique to the run and surface |
| `cli` | the CLI argv, when the args do not map to `--flag value` |
| `shape` | paths every surface's result must have; required for every verb |
| `equals` | paths whose values must equal these exactly, such as a dry run's `applied: null` |
| `items`, `id` | the result's list and each item's id; every item needs an id, and surfaces must return the same count and ids |
| `nonEmpty` | an empty list fails; otherwise it passes with a visible `vacuous` cause |
| `setup` | a verb and args called on the same surface first, to create the probe data the step acts on |
| `show` | paths whose values, from the api result, the web screen must show |
| `must` | overrides the registry's `content.must` for the step; only for registry texts that are fixture values (`frigg`, `operator`), which the live system does not have |
| `screen`, `web` | the web route (or the story's `screen`); `web.signedOut`, `web.actions` (`fill` by label, `click` a button) and `web.region` (default `main`) |
| `mutates` | changes state; runs only with `--execute` |
| `throttled` | uses a rate limit (a wrong password counts against orca's per-IP sign-in throttle of 8 attempts per 15 minutes); runs only with `--execute` |
| `handoff` | surfaces that hand the step to the web form (sign-in on cli and mcp) |
| `only` | the only surfaces the step applies to |
| `interaction` | a state reached by using the screen; web skips it until `web.actions` scripts it |
| `missing` | the orca verb the step needs and orca lacks; fails cli, mcp and api |
| `fixture` | a state only the journey fixtures produce; `n/a` everywhere |

With `--execute`, a step acts only on probe data: the inbox step raises its own `story-surface-probe-<run>-<surface>` notification and dismisses that one, and the wrong-password step signs in as a `parity-probe-<run>` user that does not exist. No step creates an account.

## Cells

`pass`, `fail` (with its cause: a missing verb, a missing screen, missing text, a data mismatch or a `vacuous` list), `warn`, `skip` (a mutating or throttled step without `--execute`, or a surface left out), `n/a`, `handoff:web`, and `pending` for iOS and Android until their clients exist.

Only mvp stories fail. A story of a later tier (its `Scope:` line) reports the same causes as `warn`, unless `journeys/gates.json` sets `"storySurfaces": "fail"`. A story with no steps in `journeys/steps.json` fails, or warns below mvp. Stories in `journeys/retired.json` are left out.

Surfaces are compared by structure: each surface's items (count and ids) or top-level keys against api's, never values, so live fields such as timestamps do not count as a mismatch. Only surfaces answered by the same orca instance (`system.detail`'s `machine_id`) are compared; a surface on another instance passes on its own checks with a `not compared` cause.

The web check reads the page's content region (`main`), so navigation and header text never satisfy it, and treats a 404 response or the error page's `404` heading as a missing screen.

The API surface calls the generated client (`ui/packages/app/src/lib/client`) with the HTTP method the OpenAPI spec gives the verb; `ts-loader.mjs` lets plain Node load it.
