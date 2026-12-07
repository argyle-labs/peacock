# parity

Runs every user story against the live system on every surface and reports a story × step × surface matrix. The journeys (`tools/journeys`) prove the clients render the stories from fixtures; parity proves the live orca serves each story through the CLI, MCP, the REST API and the web UI, with the same data on each.

```sh
npm run parity                                    # from ui/: read-only, against https://orca.scottkey.me
npm run parity -- --base http://127.0.0.1:12000   # this host's daemon
npm run parity -- --story systems/see-systems --surfaces cli,api
npm run parity -- --execute                       # also runs the steps that change state
```

It authenticates with the operator's CLI session (`$ORCA_HOME/session`, default `~/.orca/session`), which is valid only on the orca instance that issued it. It writes `tools/parity/out/matrix.json`, `index.html` and a screenshot per web step at `tools/parity/out/<category>/<story>/<step>.png` (`--out` changes the directory), and exits non-zero on any failing cell.

## Mapping

`journeys/surfaces.json` maps each step of `journeys/steps.json` to what it exercises. Every registered step must be mapped (`matrix.test.mjs` checks it).

| Field | Meaning |
| --- | --- |
| `verb`, `args` | the orca verb and its arguments, with `{target}` (the `target` system's id), `{run}` and `{secret}` (per run) and any captured value substituted |
| `cli` | the CLI argv, when the args do not map to `--flag value` |
| `items`, `id` | the result's list and each item's id; surfaces must return the same count and ids |
| `shape` | paths every surface's result must have |
| `show` | paths whose values, from the api result, the web screen must show |
| `must` | texts the web screen must show |
| `expect` | an expected error, `{ status, error }` |
| `capture` | values from the result for later steps, `{ name: path }` |
| `screen`, `web` | the web route (or the story's `screen`); `web.signedOut` and `web.actions` (`fill` by label, `click` a button) |
| `mutates` | runs only with `--execute` |
| `handoff` | surfaces that hand the step to the web form (sign-in on cli and mcp) |
| `only` | the only surfaces the step applies to |
| `interaction` | a state reached by using the screen; the call surfaces are `n/a` |
| `missing` | the orca verb the step needs and orca lacks; fails cli, mcp and api |
| `fixture` | a state only the journey fixtures produce; `n/a` everywhere |

## Cells

`pass`, `fail` (with its cause: a missing verb, a missing screen, missing text or a data mismatch), `skip` (a mutating step without `--execute`, or a surface left out), `n/a`, `handoff:web`, and `pending` for iOS and Android until their clients exist. A story with no steps in `journeys/steps.json` fails every built surface.

Surfaces are compared by structure: each surface's items (count and ids) or top-level keys against api's, never values, so live fields such as timestamps do not count as a mismatch.

The API surface calls the generated client (`ui/packages/app/src/lib/client`); `ts-loader.mjs` lets plain Node load it.
