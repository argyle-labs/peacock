# journeys

Per-step screenshots of every story journey, compared across web, iOS and Android and approved into `docs/screenshots`.

| File | Holds |
| --- | --- |
| `registry.mjs` | reads `journeys/steps.json` (the one step-name registry) and `journeys/coverage.json`; which platforms a story requires |
| `compare.mjs` | the canvas, status bar and home indicator masks, thresholds, pairing, pixel and structure diff |
| `png.mjs` | PNG decode, encode and resize on `node:zlib` |
| `captures.mjs` | the `--captures <dir>` roots and capture lookup |
| `cli.mjs` | `npm run journeys:compare [story] [--captures <dir>]...`: writes `journey-captures/compare` (HTML and JSON) and exits non-zero on a failing step |
| `approve.mjs` | `npm run journeys:approve <story> [--captures <dir>]...`: runs compare and, when every step passes, copies each required platform's captures to `docs/screenshots/<platform>/<story>/<step>.png` |
| `mock-server.mjs`, `dev-ca.mjs` | `npm run journeys:mock-server`: the journey fixtures over HTTPS for the native apps, with a local dev CA |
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

`argyle-labs/orca-ios` and `argyle-labs/orca-android` build every story from this repo's `docs/stories`, `journeys/steps.json` and `journeys/coverage.json`.

**Flows and step names**

- Each story's Maestro flow is named `<story-slug>.yaml`, the `flow` in its coverage entry: `systems/see-systems` is `see-systems.yaml`, `accounts/sign-in` is `sign-in.yaml`.
- Each screenshot uses a step name from `journeys/steps.json`, nothing else:
  - `systems/see-systems`: `roster`;
  - `accounts/sign-in`: `empty`, `wrong-password`, `signed-in`.

**Fixtures**

- Run `npm run journeys:mock-server` (from `ui/`) and point the app at it: `https://localhost:17443` on the iOS simulator, `https://10.0.2.2:17443` on the Android emulator (`JOURNEYS_MOCK_PORT` changes the port).
- It serves the same handlers and data as the web journeys (`ui/packages/app/e2e/journeys/fixtures.ts`, typed by the generated client), so every platform captures identical data.
- The operator is `operator` / `correct horse battery staple`. A wrong password answers 401 `invalid username or password`.
- A flow that starts signed in calls `POST /__journeys/session` with `{"signedIn": true}` first; `{"signedIn": false}` signs out. The session is shared by the whole server.

**HTTPS and the dev CA**

The apps are HTTPS only. On first run the server creates a local root CA in `.journeys-ca/` (gitignored); its server certificate covers `localhost`, `127.0.0.1`, `::1` and `10.0.2.2`. Trust `.journeys-ca/ca.pem` once per device:

- **iOS simulator:** `xcrun simctl keychain booted add-root-cert .journeys-ca/ca.pem`, then relaunch the app.
- **Android emulator:** apps ignore user CAs by default. Ship the CA in the debug build only:
  1. Copy `ca.pem` to `app/src/debug/res/raw/journeys_ca.pem`.
  2. Add `app/src/debug/res/xml/network_security_config.xml` with `<network-security-config><debug-overrides><trust-anchors><certificates src="@raw/journeys_ca"/></trust-anchors></debug-overrides></network-security-config>`.
  3. Reference it from the debug manifest with `android:networkSecurityConfig="@xml/network_security_config"`.

**Output**

Each run writes:

```
journey-captures/<platform>/<category>/<story>/<step>.png
journey-captures/<platform>/<category>/<story>/<step>.json   (optional)
```

- `<platform>` is `ios` or `android`, and `<category>/<story>` is the story id; for example `journey-captures/ios/systems/see-systems/roster.png` or `journey-captures/android/accounts/sign-in/wrong-password.png`.
- The PNG is a full-screen portrait device screenshot with the aspect ratio of the 390 by 844 canvas, at any resolution (iPhone 15 at 3x is 1179 by 2556). iOS keeps its status bar and home indicator, masked at top 47 and bottom 34 canvas pixels; Android's system bars are `INSETS.android` in `compare.mjs`.
- The JSON is optional for native captures. Without it, the step is compared pixel only and compare says so. When present, it is an array of the visible elements that have an accessibility role: `{ "role", "text", "x", "y", "width", "height" }` in canvas points (390 wide). `role` is one of `button`, `link`, `heading`, `textbox`, `combobox`, `img` or an explicit role, and `text` is the accessibility label.
- Use light appearance and English.

**Compare and approve**

From `ui/` in a peacock checkout:

```
npm run journeys:compare -- accounts/sign-in --captures ../../orca-ios/journey-captures --captures ../../orca-android/journey-captures
npm run journeys:approve -- accounts/sign-in --captures ../../orca-ios/journey-captures --captures ../../orca-android/journey-captures
```

- Each `--captures` root is searched for every platform after peacock's own `journey-captures`.
- A platform is required once its coverage path is `spec`, and a required platform with no PNG fails the step. Web must also have its structure JSON.
- Compare prints `PASS`, `FAIL`, or `SINGLE` ("single platform, not compared") per step.
- Approve copies into `docs/screenshots/<platform>/<story>/<step>.png` only when every step passes compare; otherwise it lists the failing steps and copies nothing.

## Web

`npm run journeys:capture` runs the `journeys-phone` Playwright project (a 390 by 763 viewport: the canvas below the status bar and above the home indicator) with every orca call answered by the shared fixtures (`ui/packages/app/e2e/journeys/fixtures.ts`, typed by the generated client), and writes `journey-captures/web-phone/<story>/<step>.png` and `.json`. Set `PLAYWRIGHT_CHANNEL=chrome` to run on an installed Google Chrome.

- Tests: `npm run test:tools`.
