# story

`npm run story <category>/<slug> [--route <path>]` (from `ui/`) reads `docs/stories/<category>/<slug>.md` and fills the templates in `templates/`: the web screen and its Storybook story, the route (`routes/<slug>` unless `--route` names an existing one), and the Playwright journey with one `test.step` per acceptance criterion. It adds the story to `journeys/steps.json` and records its coverage in `journeys/coverage.json`: web `spec`, and iOS and Android `pending` with their repo, Maestro flow name and screen name. Existing files and entries are kept.

- The title is the `# ` line, the story is the line starting `As `, the steps are the numbered list under `## Acceptance criteria` up to the next `## ` heading, and the platforms are the `Platforms:` line.
- `npm run docs:stories` (`docs.mjs`) writes each story's `## Implementation` section, the Web, iOS and Android columns of `docs/stories/README.md` and the Stories column of `docs/design/README.md`, from `journeys/coverage.json`, `journeys/steps.json` and the approved screenshots in `docs/screenshots/<web-phone|ios|android>/<story>/`. `npm run lint` fails when the output is stale.
- `npm run docs:scope` (`scope.mjs`) writes `docs/scope.md` from each story's `Scope:` line and `journeys/coverage.json`: each milestone's exit criteria, its screens and per-platform progress. `npm run lint` fails when a story has no valid scope or the doc is stale, and warns when a platform builds a later tier before an earlier one is complete.
- Tests: `npm run test:tools`.
