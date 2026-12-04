# journeys

Per-step screenshots of every story journey, compared across web, iOS and Android and approved into `docs/screenshots`.

| File | Holds |
| --- | --- |
| `registry.mjs` | reads `journeys/steps.json` (the one step-name registry) and `journeys/coverage.json`; which platforms a story requires |
| `compare.mjs` | the canvas, status bar and home indicator masks, thresholds, pairing, pixel and structure diff |
| `png.mjs` | PNG decode, encode and resize on `node:zlib` |
| `captures.mjs` | the `--captures <dir>` roots and capture lookup |
| `cli.mjs` | `npm run journeys:compare [story] [--captures <dir>]...`: writes `journey-captures/compare` (HTML and JSON) and exits non-zero on a failing step |
| `approve.mjs` | `npm run journeys:approve <story> [--captures <dir>]...`: copies each required platform's captures to `docs/screenshots/<platform>/<story>/<step>.png` |
| `report.mjs` | the HTML report |
| `coverage.mjs` | `npm run journeys:coverage`: fails when a story marked done has a pending path, or stories, coverage and steps disagree |

Run every command from `ui/`.

## Steps

Each story names its capture steps once, in `journeys/steps.json`:

```json
{ "accounts/sign-in": { "flow": "sign-in", "steps": ["empty", "wrong-password", "signed-in"] } }
```

The web journey calls `captureStep(page, '<story>', '<step>')`; the iOS and Android Maestro flow `<flow>.yaml` takes `takeScreenshot: <step>` under the same names. A step name not in the registry fails the web journey.

## Capture contract for the native repos

`argyle-labs/orca-ios` and `argyle-labs/orca-android` read `journeys/steps.json` and `journeys/coverage.json` from this repo (the coverage entry names their flow and screen), run their flows, and write:

```
journey-captures/<platform>/<category>/<story>/<step>.png
journey-captures/<platform>/<category>/<story>/<step>.json   (structure, optional until the story is done)
```

- `<platform>` is `ios` or `android`; `<category>/<story>` is the story id, for example `accounts/sign-in`.
- The PNG is a full-screen portrait device screenshot of any resolution with the aspect ratio of the 390 by 844 canvas (iPhone 15 at 3x is 1179 by 2556). iOS keeps its status bar and home indicator (masked: top 47, bottom 34 canvas pixels); Android's system bars are `INSETS.android` in `compare.mjs`.
- The JSON is an array of the visible elements that have an accessibility role: `{ "role", "text", "x", "y", "width", "height" }` in canvas points (390 wide), with `role` one of `button`, `link`, `heading`, `textbox`, `combobox`, `img` or an explicit role, and `text` the accessibility label.
- Light appearance, English, the journey's fixture data.

Then, from `ui/` in a peacock checkout:

```
npm run journeys:compare -- accounts/sign-in --captures ../../orca-ios/journey-captures --captures ../../orca-android/journey-captures
npm run journeys:approve -- accounts/sign-in --captures ../../orca-ios/journey-captures --captures ../../orca-android/journey-captures
```

Each `--captures` root is searched for every platform after peacock's own `journey-captures`. A platform is required once its coverage path is `spec`; a required platform with no capture or no structure fails the step.

## Web

`npm run journeys:capture` runs the `journeys-phone` Playwright project (a 390 by 763 viewport: the canvas below the status bar and above the home indicator) with every orca call answered by the journey's fixtures (`ui/packages/app/e2e/journeys/mock.ts`, typed by the generated client), and writes `journey-captures/web-phone/<story>/<step>.png` and `.json`. Set `PLAYWRIGHT_CHANNEL=chrome` to run on an installed Google Chrome.

- Tests: `npm run test:tools`.
