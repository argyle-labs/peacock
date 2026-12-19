---
name: add-story
description: Add a user story to peacock and generate its web screen, Storybook story, route, Playwright journey, its iOS screen, view model, navigation entry and Maestro flow in orca-ios, and the Android coverage stub. Use when starting a new screen or feature in any orca client.
---

# Add a story

A story is done when its journey passes on web, iOS and Android. Stories, steps and coverage live in peacock and are shared with `argyle-labs/orca-ios` and `argyle-labs/orca-android`.

1. Write `docs/stories/<category>/<slug>.md`: a `# Title`, one `As a…, I want to… so that…` line, a `Platforms: web, iOS, Android, macOS, TUI · Starts: …` line, a `Design:` link to the story's anchor on its board, and `## Acceptance criteria` as numbered steps. Copy the shape of a neighbouring story.
2. Add the story's anchor to its board in `docs/design/boards/` and run `npm run design:accept <board>` (from `ui/`).
3. Add the row to the category table in `docs/stories/README.md`.
4. Run `npm run story <category>/<slug>` (from `ui/`). It writes the screen and its Storybook story in `ui/packages/app/src/lib/screens/<category>/`, the route in `ui/packages/app/src/routes/<slug>/`, the journey `ui/packages/app/e2e/journey-<slug>.spec.ts` and the story's steps in `journeys/steps.json`. While the story's iOS path is `pending`, it also writes into the orca-ios checkout (`../orca-ios` beside peacock, or `--ios <path>` or `ORCA_IOS`): the SwiftUI screen `Packages/OrcaKit/Sources/OrcaUI/<Category>/<Pascal>Screen.swift`, its view model `Packages/OrcaKit/Sources/OrcaKit/<Category>/<Pascal>.swift`, the Maestro flow `maestro/<slug>.yaml` with one `takeScreenshot` per step, and the story in `destinations.json`, from which it regenerates `OrcaUI/Destination.swift` (the screens menu Root shows when signed in). It checks the id, step names, Swift names and `Destination.swift` before writing anything, skips a story whose iOS screen already exists, and marks iOS `scaffolded` only when it wrote the screen. Its coverage entry gets web `spec` and Android `pending`.
5. Build the screen from `@peacock/ui-kit` only, as a pure render of a view; the route fetches through the generated client and passes data and callbacks. Build the iOS screen the same way: the view model calls only `OrcaAPI` and holds the server's values, the screen renders them with native SwiftUI. Anything the story needs that the API does not offer goes under the story's "Missing in orca", never into client logic.
6. Name the capture steps in `journeys/steps.json`, call `captureStep` at each, and replace each `notAsserted(n)` with an assertion where the screen meets the criterion.
7. Run `npm run journeys:capture`, `npm run journeys:compare -- <category>/<slug>`, review `journey-captures/compare`, then `npm run journeys:approve -- <category>/<slug>` and `npm run docs:stories`.
8. In orca-ios, keep each flow's `takeScreenshot` names equal to the story's steps, then run `xcodegen generate`, build for a simulator and `scripts/run-flows.sh ios <slug>` against `npm run journeys:mock-server`. When the flow passes, set the story's iOS state to `done`.
9. Run `npm run lint`, `npm run typecheck`, `npm run test:tools` and the journey. `npm run journeys:coverage` fails while a story's web screen is `spec` and its iOS or Android path is not `spec` or `done`, unless that path's `exception` is the `https://gitea.scottkey.me/argyle-labs/<repo>/issues/<n>` URL tracking it.
