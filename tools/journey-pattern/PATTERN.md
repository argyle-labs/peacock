# Journey doc pattern

Version 1. Every orca client repo (peacock for web, orca-ios, orca-android, the macOS app) follows this pattern for its journey docs. Designs, screenshots and viewports differ per platform; the layout, stages, names and formats below do not. This file, the checker and the parity aggregator are written to move to the shared `argyle-labs/.github` repo; no platform repo is special.

## Principles

- **The stories are the reference.** Each platform is measured against the shared stories, steps, required content and wireframes, never against another platform.
- **Each repo gates only itself.** A repo's CI runs the checker on its own docs and captures. One platform's gaps never fail another platform's CI.
- **Parity is a report.** The aggregator collects every platform's self-reported status into `PARITY.md`. It informs; it does not gate.
- **Web first.** Work on every story lands on web first, the fastest platform to iterate on and get right, then on the native platforms. This orders the work only; every platform, web included, is still measured against the stories.
- **Nothing is silently missing.** A stage, image or variant that does not exist yet is shown as `not yet`, never omitted.

## Shared inputs

Platform-neutral, one copy, read by every repo at a pinned ref:

| Input | Path | Holds |
| --- | --- | --- |
| Stories | `docs/stories/<cat>/<slug>.md` | title, story line, `Platforms:`, `Scope:` tier, acceptance criteria, optional `## Platform differences` |
| Steps | `journeys/steps.json` | per story, the ordered step names and each step's required content |
| Wireframes | `docs/wireframes/<cat>/<slug>/<step>.svg` | one low-fidelity frame per step, rendered from a text source beside it |

These live in peacock today. A story id is `<cat>/<slug>`. A step name is kebab-case (`[a-z0-9-]+`); `story` is reserved (see Design).

## Stages

Every step goes through three stages, in this order:

1. **Wireframe**: the shared low-fidelity frame. Same for every platform.
2. **Design**: the platform's design rendered to PNG, in every declared theme.
3. **Implementation**: the platform's screenshot of the step, in every declared theme × viewport.

A stage is **complete** for a step when every required image exists, **partial** when some do, and **not started** when none do.

## Platform manifest

Each repo declares itself in `docs/journeys/platform.json`:

```json
{
  "pattern": 1,
  "platform": "web",
  "label": "Web",
  "repo": "argyle-labs/peacock",
  "themes": ["light", "dark"],
  "viewports": ["desktop", "mobile"],
  "designViewports": ["desktop", "mobile"]
}
```

- `platform`: one of `web`, `ios`, `android`, `macos`; matches the story's `Platforms:` line.
- `themes`, `viewports`: the variants this platform produces. Web uses `desktop`/`mobile`; iOS might use `phone`/`tablet`. Names are `[a-z0-9-]+`.
- `designViewports`: the viewports its designs are drawn at, a subset of `viewports`.

## Layout

```text
docs/journeys/
  platform.json
  status.json                          generated; see Status
  README.md                            generated index
  <cat>/<slug>.md                      generated story doc
  <cat>/<slug>/design/<step>.<theme>.<viewport>.png
  <cat>/<slug>/implementation/<step>.<theme>.<viewport>.png
```

- **Image names** are `<step>.<theme>.<viewport>.png`, all three parts from the shared steps and the manifest.
- **Design per step or per story.** A design drawn once for the whole story is named `story.<theme>.<viewport>.png` and stands for every step that has no design of its own.
- Every link in a generated doc is relative, so Gitea renders images inline from the file view.

## Story doc

`docs/journeys/<cat>/<slug>.md` is generated; never edit it by hand. In order:

1. `# <story title> · <platform label>`
2. The story line, the scope tier, and a link to the shared story.
3. The progress line.
4. `## <n>. <step>` for each step in `steps.json` order, each with its progression table.

### Progress line

One line, stages in order, then the other platforms:

```text
Wireframe ✓ · Design ✓ · Implementation ◐ (3/4) · iOS — · Android — · macOS ✓
```

- `✓` complete for every step, `◐ (have/need)` partial with image counts, `—` not started.
- Each other platform's marker is its own Implementation marker, read from its published `status.json`, and links to its story doc in its repo. A platform not in the story's `Platforms:` line is omitted.

### Progression table

One table per step. Three columns, always in this order and with these headers. Images are HTML `<img>` tags with a fixed `width` so the row stays on one line in Gitea:

```markdown
| Wireframe | Design | Implementation |
| --- | --- | --- |
| <img src="../../wireframes/…/empty.svg" width="200"> | light<br><img src="sign-in/design/story.light.mobile.png" width="200"><br>dark<br><img src="sign-in/design/story.dark.mobile.png" width="200"> | <table>…2×2 grid…</table> |
```

- **Wireframe**: the step's frame.
- **Design**: one image per theme, top to bottom in manifest order, each labelled with its theme.
- **Implementation**: a grid with viewports across and themes down, in manifest order, each cell labelled `<theme> · <viewport>`.
- Image width is 200 px in the Wireframe and Design columns, and 160 px in each Implementation grid cell.

### Not yet

A missing image is replaced by the text `not yet` in its place, in the same cell, with its label. A whole stage that is not started still has its column, filled with `not yet`.

## Index

`docs/journeys/README.md` is generated: one row per story, grouped by milestone (`mvp`, `post-mvp`, `1.0`, `later`), with the story link, its progress line and a thumbnail (`width="96"`) of the latest stage reached for its first step.

## Status

`docs/journeys/status.json` is generated with the docs and is what other repos and the aggregator read:

```json
{
  "pattern": 1,
  "platform": "web",
  "commit": "<sha the docs were generated from>",
  "stories": {
    "accounts/sign-in": {
      "tier": "mvp",
      "steps": {
        "empty": {
          "wireframe": "complete",
          "design": "complete",
          "implementation": { "state": "partial", "have": 3, "need": 4 },
          "content": "pass"
        }
      }
    }
  }
}
```

- `content` is the result of the step's required-content check on this platform's capture: `pass`, `fail` or `none` (no capture).

## Gates

The checker runs in each repo against that repo alone:

| Tier | Missing wireframe, design or implementation variant; content `fail`; stale generated docs |
| --- | --- |
| `mvp` | fails CI |
| `post-mvp`, `1.0`, `later` | warns |

Only stories whose `Platforms:` line names the repo's platform are checked.

## Platform differences

A story may declare where a platform intentionally differs, in its own section:

```markdown
## Platform differences

- iOS · confirm: a sheet instead of a drawer.
- Android · confirm: the content `Cancel` is the system back action.
```

Each entry is `<platform label> · <step>: <difference>`. The parity report shows the declaration beside the cell it explains. An undeclared difference is reported as a difference; nothing is skipped.

## Publishing

Each repo's release attaches `journey-docs.tar.gz`: the `docs/journeys/` tree, including `status.json`. The parity aggregator finds the latest release of each platform repo through the Gitea API, downloads that asset and reads it through this pattern.
