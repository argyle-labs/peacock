# journeys

Per-step captures of every story journey. Platforms are compared by content, not pixels: every platform shows the step's required content and the same texts and actions in the same order, while each looks native to its platform. Pixels are compared only against each capture's own approved baseline, to catch regressions. Web captures every step in each theme × viewport of `docs/journeys/platform.json` (`web.<theme>.<viewport>`); its content variant (`web.light.phone`) is the one compared by content.

| File | Holds |
| --- | --- |
| `registry.mjs` | reads `journeys/steps.json` (the one step registry), `journeys/coverage.json` and `journeys/chrome.json`; which platforms a story requires: those at `spec` or `done`; compare and approve print a `NOTE` for each native platform they skip |
| `compare.mjs` | the canvas and masks, text normalisation, the content check across platforms and the pixel check against each platform's baseline |
| `hierarchy.mjs` | `npm run journeys:hierarchy -- <dump.json> --out <step>.json`: converts a Maestro `hierarchy` dump to the structure contract |
| `png.mjs` | PNG decode, encode and resize on `node:zlib` |
| `captures.mjs` | the `--captures <dir>` roots and capture lookup |
| `cli.mjs` | `npm run journeys:compare [story] [--captures <dir>]...`: writes `journey-captures/compare` (HTML and JSON) and exits non-zero on a failing step |
| `approve.mjs` | `npm run journeys:approve <story> [--captures <dir>]...`: runs the content and baseline checks and, when every step passes, copies each required capture to its baseline: web's to `docs/journeys/<story>/implementation/<step>.<theme>.<viewport>.png` (with the content variant's `.json`), a native platform's to `docs/screenshots/<platform>/<story>/<step>.png` |
| `mock-server.mjs`, `dev-ca.mjs` | `npm run journeys:mock-server`: the journey fixtures over HTTPS for the native apps, with a local dev CA; `npm run journeys:ca -- --out <path>` writes its CA certificate |
| `report.mjs` | the HTML report |
| `coverage.mjs` | `npm run journeys:coverage`: fails when a story marked done has a path that is not `spec` or `done`, a web screen (`spec`) has an iOS or Android path that is not built and has no `exception`, an `exception` is not a `https://gitea.scottkey.me/argyle-labs/<repo>/issues/<n>` URL, or stories, coverage and steps disagree. Native states are `pending`, `scaffolded`, `spec` and `done` |

Run every command from `ui/`.

## Steps

Each story names its capture steps once, in `journeys/steps.json`, with the content each step must show (from the story's acceptance criteria) and the story's text aliases:

```json
{
  "accounts/sign-in": {
    "flow": "sign-in",
    "steps": ["empty", "wrong-password", "signed-in"],
    "content": { "empty": { "must": ["Username", "Password", "Sign in", "Create one"] } }
  }
}
```

Only `must` anchors a step's content to its story: the cross-platform check proves the platforms agree with each other, not that any of them shows what the story asks for. `npm run journeys:coverage`, compare and approve all fail a step with no `must`, and compare and approve fail a required structure with no items.

## Checks

For each step and each required platform:

1. **Required content.** Every `must` text is the text of some element in the platform's structure JSON.
2. **Same content across platforms.** Each structure is reduced to the texts of its elements (action labels included) in order. Roles and layout are ignored: Maestro's iOS hierarchy carries no element type, so an iOS button cannot be told from text. Texts that are the platform's chrome (nav bar titles, back buttons), listed per platform in `journeys/chrome.json`, are dropped; an entry is a text (any role) or `{ "role", "text" }` to drop only that role's element, so web's header link `orca` goes while a screen titled `orca` stays. Every pair of platforms must then match: same items, same order.
3. **No regression.** Each PNG is compared against its own approved baseline (above). Phone captures are fitted to the shared canvas with the platform's masks; a web foldable, tablet or desktop capture is compared as captured, with no masks, and fails at any size but its viewport's, even with no baseline; more than 3% differing fails. A step with no baseline passes (`no baseline`) only while its platform has no approved step in that story and the story is not done; otherwise the baseline was deleted and the step fails until `npm run journeys:approve -- <story> --new` accepts it.

A story may also add `chrome`, per platform, for texts that are that platform's chrome on this story's screens only (`{ "ios": ["Server"] }` for the iOS sign-in's server field, which web does not need); they are added to the platform's entries in `journeys/chrome.json`, which holds only chrome every screen shares.

Text matching is case-insensitive with whitespace collapsed. A story may add `aliases`, mapping a platform's wording to the story's (`{ "Log in": "Sign in" }`), when the platforms' conventions genuinely differ; a label that is simply wrong is fixed on the platform instead.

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

- Fixture times are relative to the moment each request is served ("last seen" is always 3 hours ago), so captures match across runs. The web journeys freeze the browser clock instead.

**HTTPS and the dev CA**

The apps are HTTPS only. On first run the server creates a local root CA in `.journeys-ca/` (gitignored); its server certificate covers `localhost`, `127.0.0.1`, `::1` and `10.0.2.2`.

The one way for a native repo to get the CA is `npm run journeys:ca -- --out <path>` (from `ui/`; a relative path resolves from where the command runs). It creates the CA if needed and writes only the CA certificate, never a key. Native repos copy it at capture time and never commit it: the output path is gitignored in each native repo.

- **iOS simulator:** `npm --prefix <peacock>/ui run journeys:ca -- --out .journeys-ca.pem`, then `xcrun simctl keychain booted add-root-cert .journeys-ca.pem` and relaunch the app.
- **Android emulator:** apps ignore user CAs by default. Ship the CA in the debug build only:
  1. `npm --prefix <peacock>/ui run journeys:ca -- --out app/src/debug/res/raw/journeys_ca.pem` (gitignored).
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
- The JSON is required on every platform. It is an array of the visible elements in reading order: `{ "role", "text", "x", "y", "width", "height" }` in canvas points (390 wide). `role` is `button`, `link`, `heading`, `textbox`, `combobox`, `checkbox`, `switch`, `img`, `text` or an explicit role, and `text` is the accessibility label (a field's label or hint, never what was typed). Only `text` and its order are compared.
- Use light appearance and English.

**Structure JSON**

Both apps dump Maestro's view hierarchy on each step's screen, right after `takeScreenshot: <step>`, and convert it with peacock's converter, so iOS and Android produce the contract the same way:

```sh
# iOS (simulator booted, app on the step's screen)
maestro --device <simulator-udid> hierarchy > /tmp/<step>.hierarchy.json
npm --prefix <peacock>/ui run journeys:hierarchy -- /tmp/<step>.hierarchy.json \
  --out journey-captures/ios/<category>/<story>/<step>.json

# Android (emulator running, app on the step's screen)
maestro --device emulator-5554 hierarchy > /tmp/<step>.hierarchy.json
npm --prefix <peacock>/ui run journeys:hierarchy -- /tmp/<step>.hierarchy.json \
  --out journey-captures/android/<category>/<story>/<step>.json
```

- On iOS the dump is XCUITest's accessibility snapshot (Maestro's XCTest driver); on Android it is `uiautomator dump` (Maestro's UiAutomator driver). Real dumps of both are in `tools/journeys/fixtures/` and pinned by `hierarchy.test.mjs`.
- What Maestro emits, and how the converter maps it:
  - **Label:** `accessibilityText`, else `text`, else `hintText`. A field (Android `EditText`, or on iOS any element with a `hintText` placeholder) is labelled by `hintText` or `accessibilityText`, else by the first text inside it (Compose puts the label there), never by what was typed.
  - **Role:** Android's `class` (`EditText` textbox, `Switch`/`ToggleButton` switch, `CheckBox`, `Button`, `Spinner`, `Image`) or `clickable="true"` (button). iOS has no class, element type or `clickable`, so iOS elements are `text` unless they are fields.
  - **Grouping:** an action with exactly one text inside takes it as its label; a clickable row with several emits each. An iOS row whose label is its children's labels joined by `, ` (`frigg, unknown, 0.2.6-rc.3`) is emitted as the children, and a label repeated by a nested element is emitted once.
  - **Dropped:** the application and window nodes (iOS labels its app node with the app name), Android's `com.android.systemui` status bar, iOS's status bar (anything ending above the 47-point mask), the on-screen keyboard (iOS `inputView`, Android input method) and everything below its top, and iOS scroll indicators (`Vertical scroll bar, 1 page`).
  - **Order and bounds:** reading order (top, then left); `bounds` are scaled to the 390-point canvas from the widest window (iOS points, Android pixels).
- Paths passed to `journeys:hierarchy` resolve from the directory the command is run in.
- Name an element exactly as the story's acceptance criteria do, or add an alias in `journeys/steps.json`. Platform-only chrome goes in `journeys/chrome.json` under `ios` or `android`.

**Compare and approve**

From `ui/` in a peacock checkout:

```
npm run journeys:compare -- accounts/sign-in --captures ../../orca-ios/journey-captures --captures ../../orca-android/journey-captures
npm run journeys:approve -- accounts/sign-in --captures ../../orca-ios/journey-captures --captures ../../orca-android/journey-captures
```

- Each `--captures` root is searched for every platform after peacock's own `journey-captures`.
- A platform is required once its coverage path is `spec`, and a required platform with no PNG or no structure JSON fails the step.
- Compare prints `PASS`, `FAIL`, or `SINGLE` ("single platform, content not compared") per step, with each platform's difference from its baseline.
- Approve copies every required PNG, and each content platform's structure JSON, to its baseline only when every step passes both the content checks and the baseline check; otherwise it lists the failing steps and copies nothing.

## Web

`npm run journeys:capture` runs a `journeys-<theme>-<viewport>` Playwright project per web variant in `docs/journeys/platform.json` (phone is 390 by 763, the canvas below the status bar and above the home indicator; foldable is 690 by 840, tablet 820 by 1180 and desktop 1280 by 800), each with that colour scheme, with every orca call answered by the shared fixtures (`ui/packages/app/e2e/journeys/fixtures.ts`, typed by the generated client), and writes `journey-captures/web/<story>/<step>.<theme>.<viewport>.png`, plus the `.json` structure for the content variant. Set `PLAYWRIGHT_CHANNEL=chrome` to run on an installed Google Chrome.

- Tests: `npm run test:tools`.

## Docs site and PR screenshots

`npm run docs:site [-- --out <dir>] [--captures <dir>]` (`tools/site/site.mjs`) builds a static site into `site-dist/`: a page per story with its text, scope tier, its design board rendered to a PNG at the story's anchor (linked to the board source in Gitea at the commit the site was built from) and each journey step's screenshots side by side for web, iOS, Android and macOS (`not built` where a platform has none), plus a landing page linking the milestones, the stories, Storybook (`/storybook/`) and orca's API reference (`/docs`), and milestone and category indexes with progress from `docs/scope.md`'s source. Screenshots come from the approved baselines, `docs/journeys` for web and `docs/screenshots` for native, or from `--captures`. Boards render offline in Playwright's Chromium (`PLAYWRIGHT_CHANNEL=chrome` uses an installed Google Chrome), with Babel served from `node_modules` instead of its CDN; the site ships only HTML, CSS and PNG so it passes orca's strict CSP. It is a development surface: `npm run dev` serves the built `site-dist/` at `/journeys/` and proxies `/storybook/` to Storybook's dev server (`npm run storybook`). Release binaries embed only the app; CI builds the docs site and Storybook so neither rots.

`npm run journeys:pr-shots -- <base> <head>` lists only the baselines a branch changes, as before and after images. With `SHOTS_DOCS_URL` set to the absolute base of wherever a built `site-dist/` is hosted (the site is not part of a release; locally `http://127.0.0.1:12004/journeys` under `npm run dev`), each row links to its story step; without it, rows are unlinked. CI writes it to the PR's check-ui job summary; no other screenshots appear in a PR.
