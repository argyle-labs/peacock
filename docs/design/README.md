# Design

The approved screens for every user story, kept beside the stories they build, shared by every orca client: web (peacock), iOS and Android.

- `boards/` holds one design-canvas file per screen. Each story has an anchor on its board, and every story in [docs/stories](../stories/README.md) links to it on its `Design:` line.
- Every board has a dark twin, `<Board>Dark.dc.html`, a wrapper page that imports the light board with the dark palette.
- Phone boards are 390 by 844 pixels and desktop boards 1280 by 860.
- Every board opens from a checkout: the design canvas reads the files in `boards/` and `./support.js`, its runtime, beside them. Open any board in a browser from a static file server rooted at `boards/`. `docs/design` is the only home of the boards.
- [consolidation.md](consolidation.md) holds the decisions that merged earlier passes into these boards.
- A story is built on every platform from its design: the web screen and its Storybook story, the iOS and Android screens, then the journeys.

## Changing a design

Boards evolve in place; git history is their version history.

1. Edit the board in `boards/`, keeping its story anchors (add one for a new story) and keeping its `Dark` twin in step.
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
| `SignIn.dc.html`, `SignInDark.dc.html` | access · Sign in + TOTP | none |
| `Search.dc.html`, `SearchDark.dc.html` | nav · Search landing (phone) | none |
| `Drawer.dc.html`, `DrawerDark.dc.html` | nav · Drawer menu | none |
| `MyApps.dc.html`, `MyAppsDark.dc.html` | enduser · My apps + credentials | none |
| `SecretReveal.dc.html`, `SecretRevealDark.dc.html` | data · Reveal secret (step-up) | none |
| `Main.dc.html`, `MainDark.dc.html` | Desktop shell · Search landing | none |
| `Notifications.dc.html`, `NotificationsDark.dc.html` | Notifications | none |
| `Approval.dc.html`, `ApprovalDark.dc.html` | ops · Notification + approve fix | none |
| `Jobs.dc.html`, `JobsDark.dc.html` | Jobs | none |
| `Topology.dc.html`, `TopologyDark.dc.html` | mesh · Topology tree | none |
| `HomeControl.dc.html`, `HomeControlDark.dc.html` | HomeControl | none |
| `CreateService.dc.html`, `CreateServiceDark.dc.html` | workloads · Create service + mounts | none |
| `PluginInstall.dc.html`, `PluginInstallDark.dc.html` | plugins · Install plugin | none |
| `TopologyGraph.dc.html`, `TopologyGraphDark.dc.html` | TopologyGraph | none |
| `Workloads.dc.html`, `WorkloadsDark.dc.html` | Workloads | none |
| `ServiceDetail.dc.html`, `ServiceDetailDark.dc.html` | ServiceDetail | none |
| `SystemDetail.dc.html`, `SystemDetailDark.dc.html` | SystemDetail | none |
| `DashboardEdit.dc.html`, `DashboardEditDark.dc.html` | DashboardEdit | none |
| `Kiosk.dc.html`, `KioskDark.dc.html` | Kiosk | none |
| `Plugins.dc.html`, `PluginsDark.dc.html` | Plugins | none |
| `UpdatePolicy.dc.html`, `UpdatePolicyDark.dc.html` | UpdatePolicy | none |
| `Backups.dc.html`, `BackupsDark.dc.html` | Backups | none |
| `People.dc.html`, `PeopleDark.dc.html` | People | none |
| `GrantEditor.dc.html`, `GrantEditorDark.dc.html` | GrantEditor | none |
| `States.dc.html`, `StatesDark.dc.html` | Shared states, tokens, status badges | none |

### Canvas

| File | Shows |
| --- | --- |
| `canvas.json` | board placement and row titles on the design canvas |
| `support.js` | the design canvas runtime |
