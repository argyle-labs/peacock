---
name: add-story
description: Add a user story to peacock and generate its web screen, Storybook story, route, Playwright journey and the iOS and Android coverage stubs. Use when starting a new screen or feature in any orca client.
---

# Add a story

A story is done when its journey passes on web, iOS and Android. Stories, steps and coverage live in peacock and are shared with `argyle-labs/orca-ios` and `argyle-labs/orca-android`.

1. Write `docs/stories/<category>/<slug>.md`: a `# Title`, one `As a…, I want to… so that…` line, a `Platforms: web, iOS, Android, macOS, TUI · Starts: …` line, a `Design:` link to the story's anchor on its board, and `## Acceptance criteria` as numbered steps. Copy the shape of a neighbouring story.
2. Add the story's anchor to its board in `docs/design/boards/` and run `npm run design:accept <board>` (from `ui/`).
3. Add the row to the category table in `docs/stories/README.md`.
4. Run `npm run story <category>/<slug>` (from `ui/`). It writes the screen and its Storybook story in `ui/packages/app/src/lib/screens/<category>/`, the route in `ui/packages/app/src/routes/<slug>/`, the journey `ui/packages/app/e2e/journey-<slug>.spec.ts`, the story's steps in `journeys/steps.json`, and its coverage entry with iOS and Android pending (Maestro flow and screen name) in `journeys/coverage.json`.
5. Build the screen from `@peacock/ui-kit` only, as a pure render of a view; the route fetches through the generated client and passes data and callbacks. Anything the story needs that the API does not offer goes under the story's "Missing in orca", never into client logic.
6. Name the capture steps in `journeys/steps.json`, call `captureStep` at each, and replace each `notAsserted(n)` with an assertion where the screen meets the criterion.
7. Run `npm run journeys:capture`, `npm run journeys:compare -- <category>/<slug>`, review `journey-captures/compare`, then `npm run journeys:approve -- <category>/<slug>` and `npm run docs:stories`.
8. Run `npm run lint`, `npm run typecheck`, `npm run test:tools` and the journey.
