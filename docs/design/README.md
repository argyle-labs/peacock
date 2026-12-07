# Design

The approved screens for every user story, kept beside the stories they build, shared by every orca client: web (peacock), iOS and Android.

## Principles

- **Mobile first.** The phone frame is the primary design. The foldable, tablet and desktop frames derive from it: the same content in the same order, using the extra width the way that form factor does.
- **Four sizes.** Every story is drawn at each design viewport:

  | Viewport | Size | Layout |
  | --- | --- | --- |
  | `phone` | 390 × 844 | one column; detail opens as a bottom sheet |
  | `foldable` | 690 × 840 | unfolded book-style foldable; detail opens as a pane beside the list |
  | `tablet` | 820 × 1180 | portrait; detail opens as a pane beside the list |
  | `desktop` | 1280 × 860 | sidebar navigation; detail opens as a right-side drawer |

- **Clear top level.** The top level shows what tells the operator, at a glance, that something is wrong and roughly what: each item's name, its one status, every signal that can indicate a problem (disk or mount pressure, failed or stopped services, update or backup failures, a stale last-seen, errors, pending approvals) and its primary action. Signals sit in the same place on every row, stay neutral while healthy and take a semantic colour only past a threshold. Items with problems come first with a one-line reason, and lists open with a summary such as "2 need attention". A problem signal is never hidden to reduce clutter.
- **Detail in drawers and popovers.** Explanation, history, raw values, versions, timestamps, configuration, logs, the breakdown behind a signal, remediation steps and every secondary action live in the drawer. Each story has a second frame with its drawer open, and a journey step whose state the two frames cannot show (a confirmation, progress, a result, a failure, a disconnect) gets a frame of its own.
- **Calm.** Generous spacing, one accent colour, semantic colour only for state that needs attention, few borders and cards, at most two type sizes per row.
- **Material 3.** The story boards use Material 3 (Material You), the language of the Android app: colour roles from tonal palettes, tonal surfaces and cards, rounded shapes, filled, tonal and outlined buttons, chips, a navigation bar on phone and foldable, a navigation rail on tablet and a navigation drawer on desktop, a bottom sheet for detail on phone and a side sheet on the larger sizes.

## Layout

- `boards/` holds one design-canvas file per screen. Each story has an anchor on its board, and every story in [docs/stories](../stories/README.md) links to it on its `Design:` line. The anchor marks the story's phone frame; each frame carries `<anchor>-<viewport>`, its drawer-open frame `<anchor>-detail-<viewport>` and the frame of a journey step named on its `Design:` line (` · steps: <step>, …`) `<anchor>-<step>-<viewport>`.
- Every board has a dark twin, `<Board>Dark.dc.html`, a wrapper page that imports the light board with the dark palette, so every frame has a dark twin.
- `boards/kit.css` holds the shared frame sizes, layouts and components every story board uses. Its colour tokens (`--md-*`, light in `kit.css`, dark in `kit-dark.css`) are Material 3 roles generated with [`@material/material-color-utilities`](https://github.com/material-foundation/material-color-utilities) 0.3.0: the vibrant scheme of seed `#0A8FC2`, plus `ok` (`#2E9D57`) and `warn` (`#D99A00`) as custom colours harmonised with the seed. Errors use the scheme's error role and informational state its tertiary role.
- `npm run journeys:designs` (from `ui/`) renders each story's top-level frame (`_story`), drawer-open frame (`detail`) and the frames of its named journey steps in both themes at the four viewports to `docs/journeys/<cat>/<slug>/design/<step>.<theme>.<viewport>.png`. It fails a frame whose list cuts a block at its bottom edge or the navigation bar, or shows a section heading without its content: every frame ends on a block edge.
- Boards set their type in Inter from `boards/inter.css` and `InterVariable.woff2` beside it, so a render looks the same on every machine.
- Every board opens from a checkout: the design canvas reads the files in `boards/` and `./support.js`, its runtime, beside them. Open any board in a browser from a static file server rooted at `boards/`. `docs/design` is the only home of the boards.
- [consolidation.md](consolidation.md) holds the decisions that merged earlier passes into these boards.
- A story is built on every platform from its design: the web screen and its Storybook story, the iOS and Android screens, then the journeys.

## Changing a design

Boards evolve in place; git history is their version history.

1. Edit the board in `boards/`, phone frame first, keeping its story anchors (add one, with its frames at all four viewports, for a new story) and keeping its `Dark` twin in step.
2. Update the story's `Design:` link and criteria when they change, and add the board to the table below.
3. Run `npm run design:accept <file...>` (from `ui/`) for each changed, added or removed file, and commit the board with `boards.sha256`.
4. Build the changed screens to the new board.

When a built screen and a board disagree, the board is the specification and the gap is an issue.

## Protection

`tools/lint/design-boards.mjs` runs in `npm run lint` and fails when a story has no `Design:` line, its link has no board or anchor, a board is missing from this page, a board has no dark twin, or a file in `boards/` differs from `boards.sha256`. The manifest holds one hash line per file.

## Files

Each file below sits in `boards/`. The Stories column is generated from each story's `Design:` line by `npm run docs:stories`.

| Files | Shows | Stories |
| --- | --- | --- |
| `FirstRun.dc.html`, `FirstRunDark.dc.html` | access · First run | none |
| `SignIn.dc.html`, `SignInDark.dc.html` | access · Sign in + create an account | [accounts/hand-off-a-cli-sign-in](../stories/accounts/hand-off-a-cli-sign-in.md), [accounts/sign-in](../stories/accounts/sign-in.md), [accounts/sign-up](../stories/accounts/sign-up.md) |
| `Search.dc.html`, `SearchDark.dc.html` | nav · Search landing (phone) | none |
| `Drawer.dc.html`, `DrawerDark.dc.html` | nav · Drawer menu | none |
| `MyApps.dc.html`, `MyAppsDark.dc.html` | enduser · My apps + credentials | none |
| `SecretReveal.dc.html`, `SecretRevealDark.dc.html` | data · Reveal secret (step-up) | none |
| `Main.dc.html`, `MainDark.dc.html` | Desktop shell · Search landing | none |
| `Notifications.dc.html`, `NotificationsDark.dc.html` | Notifications | [notifications/work-the-inbox](../stories/notifications/work-the-inbox.md) |
| `Approval.dc.html`, `ApprovalDark.dc.html` | ops · Approve a plan | [notifications/approve-a-plan](../stories/notifications/approve-a-plan.md) |
| `Jobs.dc.html`, `JobsDark.dc.html` | Jobs | none |
| `Topology.dc.html`, `TopologyDark.dc.html` | mesh · Mount health | [systems/check-mount-health](../stories/systems/check-mount-health.md) |
| `HomeControl.dc.html`, `HomeControlDark.dc.html` | HomeControl | none |
| `CreateService.dc.html`, `CreateServiceDark.dc.html` | workloads · Adopt a service | [services/adopt-a-service](../stories/services/adopt-a-service.md) |
| `PluginInstall.dc.html`, `PluginInstallDark.dc.html` | plugins · Install plugin | [plugins/install-a-plugin](../stories/plugins/install-a-plugin.md) |
| `TopologyGraph.dc.html`, `TopologyGraphDark.dc.html` | TopologyGraph | [fleet/see-topology](../stories/fleet/see-topology.md) |
| `Workloads.dc.html`, `WorkloadsDark.dc.html` | Systems roster · Place workloads | [services/place-workloads](../stories/services/place-workloads.md), [systems/see-systems](../stories/systems/see-systems.md), [systems/triage-an-unreachable-system](../stories/systems/triage-an-unreachable-system.md) |
| `ServiceDetail.dc.html`, `ServiceDetailDark.dc.html` | ServiceDetail | [services/control-a-service](../stories/services/control-a-service.md), [tools/run-a-tool-action](../stories/tools/run-a-tool-action.md) |
| `SystemDetail.dc.html`, `SystemDetailDark.dc.html` | SystemDetail | [fleet/manage-ups-power](../stories/fleet/manage-ups-power.md), [systems/change-system-state](../stories/systems/change-system-state.md), [systems/check-sleep-and-resume](../stories/systems/check-sleep-and-resume.md), [systems/clean-up-disk](../stories/systems/clean-up-disk.md), [systems/open-a-system](../stories/systems/open-a-system.md), [systems/reboot-to-apply](../stories/systems/reboot-to-apply.md), [systems/restart-the-orca-daemon](../stories/systems/restart-the-orca-daemon.md), [systems/wake-a-system](../stories/systems/wake-a-system.md), [systems/watch-a-workstation](../stories/systems/watch-a-workstation.md) |
| `DashboardEdit.dc.html`, `DashboardEditDark.dc.html` | DashboardEdit | none |
| `Kiosk.dc.html`, `KioskDark.dc.html` | Kiosk | none |
| `Plugins.dc.html`, `PluginsDark.dc.html` | Plugins · Installed | [plugins/see-plugins](../stories/plugins/see-plugins.md) |
| `PluginsDiscover.dc.html`, `PluginsDiscoverDark.dc.html` | Plugins · Discover | none |
| `UpdatePolicy.dc.html`, `UpdatePolicyDark.dc.html` | UpdatePolicy | [fleet/roll-out-an-update](../stories/fleet/roll-out-an-update.md) |
| `Backups.dc.html`, `BackupsDark.dc.html` | Backups | [systems/back-up-and-restore](../stories/systems/back-up-and-restore.md) |
| `People.dc.html`, `PeopleDark.dc.html` | People | none |
| `GrantEditor.dc.html`, `GrantEditorDark.dc.html` | GrantEditor | none |
| `States.dc.html`, `StatesDark.dc.html` | Shared states, tokens, status badges | none |

### Canvas

| File | Shows |
| --- | --- |
| `canvas.json` | board placement and row titles on the design canvas |
| `kit.css` | the light Material 3 colour tokens and the shared frame sizes, layouts and components of the story boards |
| `kit-dark.css` | the dark Material 3 colour tokens, linked by the story boards' `Dark` twins |
| `inter.css`, `InterVariable.woff2` | the Inter typeface every board uses ([Inter](https://github.com/rsms/inter) 4.1) |
| `InterVariable.LICENSE.txt` | the Inter licence (SIL Open Font License 1.1) |
| `support.js` | the design canvas runtime |
