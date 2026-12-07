# Journey doc pattern

Version 1. Every orca client repo (peacock for web, orca-ios, orca-android, the macOS app and, once it exists, the TUI) follows this pattern for its journey docs. Designs, screenshots and viewports differ per platform; the layout, stages, names and formats below do not.

## Principles

- **The stories are the reference.** Each platform is measured against the shared stories, steps, required content and wireframes, never against another platform.
- **Web first.** Work on every story lands on web first, the fastest platform to iterate on and get right, then on the native platforms. This orders the work only; every platform, web included, is still measured against the stories.
- **Each repo gates only itself.** A repo's CI runs the checker on its own docs and captures. One platform's gaps never fail another platform's CI.
- **Parity is a report.** The aggregator collects every platform's self-reported status into `PARITY.md`. It informs; it does not gate.
- **Nothing is silently missing.** A stage, image, variant, story or platform that is absent is shown or flagged, never omitted.

## Shared inputs

Platform-neutral, one copy, published by peacock and pinned by release tag (see Pinning):

| Input | Path | Holds |
| --- | --- | --- |
| Stories | `docs/stories/<cat>/<slug>.md` | title, story line, `Platforms:`, `Scope:`, acceptance criteria, optional `## Platform differences` |
| Steps | `journeys/steps.json` | per story, the ordered step names, each step's required content and the story's text aliases |
| Chrome | `journeys/chrome.json` | the navigation chrome texts the content check drops, keyed by `web.desktop`, `web.tablet`, `web.foldable`, `web.phone`, `ios`, `android`, `macos`, `tui` |
| Coverage | `journeys/coverage.json` | per story and platform, the build state, until it is retired (see What it replaces) |
| Wireframes | `docs/wireframes/<cat>/<slug>/<step>.txt` and `.svg` | one low-fidelity frame per step |
| Gates | `journeys/gates.json` | which adoption gates are on (see Wireframes and Design) |
| Retired | `journeys/retired.json` | retired story ids and why (see Retired stories) |

A story id is `<cat>/<slug>`. A step name matches `[a-z0-9-]+`. A platform with one viewport is keyed by its name alone; one with several is keyed `<platform>.<viewport>`. Web's keys are `web.phone`, `web.foldable`, `web.tablet` and `web.desktop`.

### Story lines

The checker parses these lines exactly as they appear in every story today:

```text
Platforms: web, iOS, Android, macOS, TUI · Starts: signed in, on a system
Scope: mvp · decided · The basic safe actions with plan and confirmation.
```

- **`Platforms:`** The text after `Platforms:` up to the first `·` is a comma-separated list. Names are trimmed and compared case-insensitively against the platform enum: `web`, `ios`, `android`, `macos`, `tui`. An unknown name is an error. The `· Starts:` suffix is the journey's starting state; the checker ignores it.
- **`Scope:`** Three `·`-separated parts: tier (`mvp`, `post-mvp`, `1.0`, `later`), status (`proposed`, `decided`), rationale. `later` means beyond 1.0 and is not scheduled.
- **TUI** is a declared platform with no repo yet. It is reported as not started until a TUI repo publishes status.

## Stages

Every step goes through three stages, in this order:

1. **Wireframe**: the shared low-fidelity frame. Same for every platform.
2. **Design**: the platform's design rendered to PNG, in every declared theme and design viewport. Designs are mobile first: the phone frame is the primary design, and every larger size derives from it with the same content in the same order. Every story is drawn at four sizes, `phone` 390×844, `foldable` 690×840 (unfolded book-style), `tablet` 820×1180 (portrait) and `desktop` 1280×860, each as a top-level frame (`_story`) and a frame with its detail drawer or popover open (`detail`), plus a frame for each journey step whose state those two cannot show, named after the step. Web renders its design boards with the board renderer (`tools/site/boards.mjs`), each theme from the board or its `Dark` twin, to `design/<step>.<theme>.<viewport>.png`.
3. **Implementation**: the platform's screenshot of the step, in every declared theme × viewport.

A stage is **complete** for a step when every required image exists, **partial** when some do, and **not started** when none do.

**Design adoption.** A missing MVP design fails at every setting of the designs gate; the gate never weakens MVP. While `journeys/gates.json` sets `"designs": "warn"`, the web board renderer reports a later-tier story whose board has its anchor but no frames yet as *design pending* and skips it, and the checker warns on its missing designs as it does for every later tier. A story that is MVP, has frames, or names step frames on its `Design:` line fails on any missing or cut frame. Without the key, or at `"fail"`, the renderer fails a pending story too.

## Wireframes

- **Source:** `docs/wireframes/<cat>/<slug>/<step>.txt`, a plain-text frame drawn with `+ - |` box characters, the same form as the frames in today's `docs/wireframes/0N-*.md`. Notes for the frames go in `docs/wireframes/<cat>/<slug>/README.md`.
- **Rendered:** `<step>.svg` beside it, generated by the pattern's wireframe script (`npm run wireframes`): each line as monospace text inside the frame, with line endings normalised, tabs expanded to 4-column stops, wide characters counted as two columns and control characters replaced. Never edited by hand.
- **Migration:** each `## F<n>` frame in `docs/wireframes/0N-*.md` that matches a story step moves to that step's `.txt`; its bullet notes move to the story's wireframe `README.md`. Frames that match no step stay as notes there. Each `0N-*.md` is deleted once all its frames have moved.
- **Two different failures.** A `.txt` whose `.svg` is missing or differs from a fresh render is a *stale generated SVG*: drift in a generated file, a hard failure at every tier. A step with no `.txt` at all has *no wireframe*, which follows the wireframes gate below.
- **Adoption:** a step with no wireframe warns for every tier until the MVP stories all have wireframes (slice F). Then `journeys/gates.json` sets `"wireframes": "fail"` and a missing MVP wireframe fails like any other MVP gap.

## Platform manifest

Each repo declares itself in `docs/journeys/platform.json`:

```json
{
  "pattern": 1,
  "platform": "web",
  "label": "Web",
  "repo": "argyle-labs/peacock",
  "inputs": "v0.4.0",
  "themes": ["light", "dark"],
  "viewports": ["desktop", "tablet", "foldable", "phone"],
  "designViewports": ["desktop", "tablet", "foldable", "phone"],
  "heights": { "desktop": 180, "tablet": 260, "foldable": 230, "phone": 240 },
  "primaryViewport": "phone",
  "contentTheme": "light",
  "done": ["accounts/sign-in"],
  "journeys": {
    "accounts/sign-in": "ui/packages/app/e2e/journey-sign-in.spec.ts"
  }
}
```

- `platform`: one of the enum names.
- `inputs`: the peacock release tag whose shared inputs this repo is measured against.
- `themes`, `viewports`: the variants this platform produces. Web uses `phone` (390×763, the shared canvas), `foldable` (690×840), `tablet` (820×1180) and `desktop` (1280×800); every web viewport but `phone` is compared as captured and fails at any other size. Names match `[a-z0-9-]+`.
- `designViewports`: the viewports its designs are drawn at, a subset of `viewports`. Web draws every design at all four.
- `heights`: the display height in pixels of an image of each viewport in the generated docs.
- `primaryViewport`, `contentTheme`: the viewport and theme whose capture the content check reads, the content variant. `contentTheme` defaults to `light`; the checker requires it to be one of `themes` and `primaryViewport` to be one of `viewports`.
- `done`: the stories this platform has finished. A done story expects an approved image for every theme × viewport of every step, so deleting any of them is a regression failure at every tier.
- `journeys`: the repo's journey test (web spec, Maestro flow, …) for each story it implements.

## Layout

```text
docs/journeys/
  platform.json
  status.json                          generated; see Status
  README.md                            generated index
  <cat>/<slug>.md                      generated story doc
  <cat>/<slug>/design/<step>.<theme>.<viewport>.png
  <cat>/<slug>/implementation/<step>.<theme>.<viewport>.png
  <cat>/<slug>/implementation/<step>.<contentTheme>.<primaryViewport>.json
```

- **Image names** are `<step>.<theme>.<viewport>.png`, all three parts from the shared steps and the manifest.
- The content variant's capture (`<contentTheme>.<primaryViewport>`) has a `.json` structure beside its PNG: the ordered elements with role and text that the content check reads.
- **Story-wide design.** A design drawn once for the whole story is named `_story.<theme>.<viewport>.png`. For each step, theme and viewport, the step's own design is used if it exists, else the `_story` one of the same theme and viewport. The fallback is per theme: a step may have its own light design and fall back to `_story` for dark. The checker rejects a step named `_story`.
- Every link in a generated doc is relative, so Gitea renders images inline from the file view.

## Story doc

`docs/journeys/<cat>/<slug>.md` is generated; never edit it by hand. In order:

1. `# <story title> · <platform label>`
2. The story line, the scope tier, a link to the shared story, and a link to `PARITY.md` for the other platforms.
3. The progress line.
4. `## <n>. <step>` for each step in `steps.json` order, each with its progression table.

A story doc shows only its own platform. Other platforms' status lives in `PARITY.md`, so one platform's release never makes another repo's docs stale.

### Progress line

One line, the three stages in order:

```text
Wireframe ✓ · Design ✓ · Implementation ◐ (3/4)
```

- `✓` complete for every step, `◐ (have/need)` partial with image counts, `—` not started.

### Progression table

One table per step. Three columns, always in this order and with these headers. Images are HTML `<img>` tags with a fixed `height` from the manifest, so every image in a row lines up:

```markdown
| Wireframe | Design | Implementation |
| --- | --- | --- |
| <img src="…/empty.svg" height="240"> | light<br><img src="sign-in/design/_story.light.phone.png" height="240"><br>dark<br><img src="sign-in/design/_story.dark.phone.png" height="240"> | <table><tr><th></th><th>desktop</th><th>phone</th></tr><tr><th>light</th><td><img … height="120"></td><td>…</td></tr><tr><th>dark</th><td>…</td><td>…</td></tr></table> |
```

- **Wireframe**: the step's frame, at the height of the story's first design viewport.
- **Design**: one image per theme, top to bottom in manifest order, each labelled with its theme, at its viewport's height.
- **Implementation**: a grid with viewports across and themes down, in manifest order, each image at half its viewport's height.

### Not yet

A missing image is replaced by the text `not yet` in its place, in the same cell, with its label. A whole stage that is not started still has its column, filled with `not yet`.

### Rendering on Gitea

Verified on this Gitea (28.2.0) with a throwaway branch: relative `<img>` sources in a markdown table are rewritten to the repo's `/media/` URLs and render inline; `height` survives sanitising; a nested `<table>` with `<th>` and `<td>` inside a markdown table cell renders; SVG is served as `image/svg+xml` with `nosniff`. Plain markdown images render too.

## Index

`docs/journeys/README.md` is generated: one row per story naming this platform, grouped by milestone (`mvp`, `post-mvp`, `1.0`, `later`), with the story link, its progress line and a thumbnail at least 120 px high of the latest stage reached for its first step. It links to `PARITY.md`.

## Status

`docs/journeys/status.json` is generated with the docs. It is the one status source for the platform:

```json
{
  "pattern": 1,
  "platform": "web",
  "inputs": "v0.4.0",
  "commit": "sha256:<hash of the generation sources>",
  "stories": {
    "accounts/sign-in": {
      "tier": "mvp",
      "steps": {
        "empty": {
          "wireframe": "complete",
          "design": "complete",
          "implementation": { "state": "partial", "have": 3, "need": 4 },
          "images": ["accounts/sign-in/implementation/empty.light.phone.png"],
          "content": {
            "result": "pass",
            "items": ["\"Sign in to orca\"", "\"Username\"", "\"Password\"", "\"Sign in\""]
          }
        }
      }
    }
  }
}
```

- `inputs`: the pinned peacock tag, or `worktree@<git sha>` for peacock itself (see Pinning).
- `commit`: a SHA-256 over the sources the docs were generated from, in a fixed order: the shared inputs, the manifest, every capture and every design image. Regenerating from the same sources gives the same value, whatever the git history.
- `images`: every image the story doc references for the step, relative to `docs/journeys/`.
- `content.items`: the step's content list, in order, as extracted from the content variant's structure (`contentOf`: normalised texts with chrome dropped and aliases applied). `content.result` is the required-content check: `pass`, `fail` or `none` when there is no capture.

### What it replaces

- **`journeys/coverage.json`** ships inside `journey-inputs` until it is retired. A platform's per-story state moves to its `status.json`, its journey test per story to `platform.json` `journeys`, and the `done` status to `platform.json` `done`. Once every repo publishes status, the story tooling reads those instead and the file is deleted.
- **Generated `## Implementation` sections** in the stories are removed. Each story instead links to `PARITY.md` and to each platform's story doc.
- **Web baselines** live at `docs/journeys/<cat>/<slug>/implementation/<step>.<theme>.<viewport>.png`, with the content variant's `.json`; the approval and content-compare tools read and write them there. `docs/screenshots/<platform>/` holds only native baselines.

## Gates

The checker runs in each repo against that repo alone. It covers only stories whose `Platforms:` line names the repo's platform:

| Tier | Missing wireframe (once its gate is on), design or implementation variant; content `fail`; stale generated docs or SVGs |
| --- | --- |
| `mvp` | fails CI |
| `post-mvp`, `1.0`, `later` | warns |

Later tiers warn for as long as they are later; the tiers are the plan.

## Platform differences

A story may declare where a platform intentionally differs, in its own section:

```markdown
## Platform differences

- iOS · confirm: a sheet instead of a drawer.
- Android · confirm: the content `Cancel` is the system back action.
- TUI · not built: the TUI has no image preview.
```

- Each entry is `<platform> · <step>: <difference>`, or `<platform> · not built: <reason>`.
- Removing a platform from a story's `Platforms:` line requires a `not built` entry for it with the reason. peacock's CI owns this rule: it compares every story's `Platforms:` with the previous release tag and fails when a platform was removed without its entry.
- The parity report shows each declaration beside the cell it explains. An undeclared difference is reported as a difference; nothing is skipped.

## Retired stories

A story is never silently removed. `journeys/retired.json` lists each retired story id with its reason:

```json
{ "systems/check-mount-health": "merged into systems/open-a-system" }
```

peacock's CI compares the story files with the previous release tag and fails when a story file was deleted, or its id changed by a rename, without an entry here. A retired story drops out of every platform's checks and shows as retired in `PARITY.md`.

## Pinning and access

- **Inputs by tag.** Each peacock release attaches `journey-inputs-<tag>.tar.zst` (the shared inputs above) and `journey-pattern-<tag>.tar.zst` (the checker, the content compare, the wireframe renderer and the doc generator, versioned together), each with a `.sha256`, packed by the shared release-artifact action. A repo pins both with `platform.json` `inputs` and fetches them by that tag.
- **Recorded.** `status.json` records the `inputs` tag it was measured against.
- **peacock reads its own working tree.** Web goes first, so peacock's checker reads the inputs in its working tree, not a tag, and records `inputs: "worktree@<git sha>"`. The aggregator treats peacock's working tree as the current inputs: a native repo is behind when its tag is older than the latest release and the inputs have changed since.
- **Release step.** peacock's release job `journey-bundles` stages both bundles from the tagged tree with `tools/journey-pattern/pack.mjs` and attaches them.
- **Read token.** Native CI and the aggregator read peacock with the token of a dedicated Gitea bot user with read access to peacock, orca-ios, orca-android, the macOS repo and the TUI repo, and nothing else, scoped `read:repository`. The token is kept in orca secrets and provisioned into each repo as the Actions secret `JOURNEYS_READ_TOKEN`.
- **Home.** The pattern package lives in peacock (`tools/journey-pattern/`) and is released with peacock for now. Moving it to `argyle-labs/.github` as a reusable workflow is a later step; the tag-pinned fetch stays the same.

## Checker

`tools/journey-pattern/check.mjs`:

- `node check.mjs --inputs <shared inputs> --repo <platform repo>` checks one repo's `docs/journeys` against the inputs: the manifest, step names, story lines, and every gate above. It prints each error and warning and exits non-zero on any error. peacock passes its own working tree for both.
- `node check.mjs history [--since <tag>]` is peacock's not-built and retired-story check against the previous release tag.
- The reusable workflow a platform repo calls is `tools/journey-pattern/workflows/journey-check.yml`, written for `argyle-labs/.github`: it fetches the pinned bundles with `JOURNEYS_READ_TOKEN`, verifies their checksums and runs the checker.
- `node check.mjs stories` also fails every stale generated SVG in the shared inputs, so peacock cannot ship one; the repo check reports `<step>: stale generated SVG` (always an error) separately from `<step>: no wireframe` (per the wireframes gate).
- The stale-docs check lands with the doc generator (slice E).

## Parity aggregator

Run from peacock's CI or any repo with the read token. It writes `docs/journeys/PARITY.md`: a matrix of story × step × platform with a status per cell and the reason when a cell is not at parity.

- **Fresh data.** It reads each platform repo's default branch through the Gitea API: `docs/journeys/platform.json`, `docs/journeys/status.json`, and the images it spot-checks. It does not wait for a release.
- **Coverage.** It flags a repo with no `status.json`, a `status.json` missing a story whose `Platforms:` names that platform, and a platform pinned to an older `inputs` tag than the latest release.
- **Images.** It spot-checks that images listed in `status.json` exist on that branch.
- **Content.** Where a step's structure JSON is on the branch, it recomputes `content.items` from it with the pinned `contentOf` rather than trusting the reported list. It then runs `compareContent` between every pair of platforms' `content.items` and reports each difference not covered by a `Platform differences` entry.
- **TUI** and any platform without a repo show as not started.
- **Self-report risk.** Stage states, image lists, and content lists without a structure JSON are taken from each repo's own `status.json`. The image spot-check and the recomputed content limit this, but a repo that commits a wrong status and matching files is believed. Each repo's own checker is what keeps its status honest.

## Native platforms

- Theme capture on iOS and Android is verified when each repo adopts the pattern. Maestro switches dark mode through device settings, not from the flow, so each repo documents how its capture sets the theme.
- Each native repo adds `docs/journeys/platform.json`, generates its story docs, index and `status.json` with the pinned pattern package, and runs the checker in CI. The aggregator reads its default branch, so no release asset is needed.
