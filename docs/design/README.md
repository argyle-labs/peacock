# Design

The approved screens for every user story, kept beside the stories they build, shared by every orca client: web (peacock), iOS and Android.

- `boards/` holds one design-canvas file per screen. Each story has an anchor on its board, and every story in [docs/stories](../stories/README.md) links to it on its `Design:` line.
- Every board is a full design in light and dark: `<Board>.dc.html` is light and `<Board>Dark.dc.html` is the same screens with the dark tokens and the same story anchors.
- Each board draws the phone layout first (390 by 844), then desktop (1440 wide). Each board's canvas size and place on the design canvas are in `canvas.json`.
- Boards hold screens only. The task-by-task journeys are in [journeys.md](journeys.md), and how Storage, Network and Services connect is in [storage-network.md](storage-network.md).
- Boards are shaped from real mesh data read with read-only orca verbs and drawn in privacy mode: aliased names (`node-N`, `media-N`, `user N`, `share-N`) and masked addresses.
- No screen carries an orca or peacock logo or wordmark; app icons from `icon-*.svg` are fine.
- A board with no story in the table below is a reference screen: it shows the design language and has no story built from it yet.
- Every board opens from a checkout: the design canvas reads the files in `boards/` and `./support.js`, its runtime, beside them. Open any board in a browser from a static file server rooted at `boards/`. `docs/design` is the only home of the boards.
- [consolidation.md](consolidation.md) holds the decisions behind these boards (design v1).
- A story is built on every platform from its design: the web screen and its Storybook story, the iOS and Android screens, then the journeys.

## Design system

One shared system serves every board and every client.

- **Tokens.** Each theme sets the same names: `--bg`, `--surface`, `--surface-2`, `--border`, `--text`, `--muted`, `--accent`, `--accent-soft`, `--on-accent`, `--ok`, `--warn`, `--err`, `--info` and a `-soft` fill for each, the chart series `--c1` to `--c5` and the chart `--track`. Light is the default; dark swaps the values, never the names.
- **Type.** 12, 14, 16, 20, 24 and 32 pixels (`--fs-xs` to `--fs-2xl`). Body text is 16; section labels are 13, upper case.
- **Spacing.** 4, 8, 12, 16, 24 and 32 pixels (`--sp-1` to `--sp-6`).
- **Tap sizes.** Every control is at least 44 pixels tall (`--tap`), and a list row at least 56 (`--row`), 72 with two lines, with 8 pixels between rows. Phone primary actions are full-width at 52.
- **Shapes.** Radii 10, 14 and 20 pixels. Status is a pill or a dot in the status colour, never colour alone.
- **Charts.** A donut or pie for proportions, bars or sparklines for usage over a set or over time; numbers sit in the legend beside them.
- **Navigation.** Phone: a bottom tab bar (Home, Browse, My services, then Fleet and More for admins). Desktop: one side nav, with admin sections role-filtered in.
- **Pages.** An overview shows state, health, the one or two things that need attention and the primary actions. Each fact lives in exactly one tab; addresses and "reachable at" appear only in Routes.
- **Interaction.** Boards draw the real interaction: tapping a row expands it, a tab switches its pane, a guarded action opens its plan, then confirms.

## Changing a design

Boards evolve in place; git history is their version history.

1. Edit the board in `boards/`, keeping its story anchors (add one for a new story) and keeping its `Dark` twin in step: a full dark copy gets the same change and the same anchors.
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
| `Home.dc.html`, `HomeDark.dc.html` | Home for everyone: inbox, your services, requests; approvals role-filtered in for admins | [notifications/approve-a-plan](../stories/notifications/approve-a-plan.md), [notifications/work-the-inbox](../stories/notifications/work-the-inbox.md) |
| `Dashboard.dc.html`, `DashboardDark.dc.html` | Dashboard: what needs attention, systems, containers, services and storage as charts, disk use by system | [fleet/roll-out-an-update](../stories/fleet/roll-out-an-update.md) |
| `Topology.dc.html`, `TopologyDark.dc.html` | Topology tree: tap a row to expand it in place, › opens its page | [fleet/browse-topology](../stories/fleet/browse-topology.md), [fleet/see-topology](../stories/fleet/see-topology.md), [systems/see-systems](../stories/systems/see-systems.md) |
| `Services.dc.html`, `ServicesDark.dc.html` | Services, workloads, libraries and downloads | [services/adopt-a-service](../stories/services/adopt-a-service.md), [services/deploy-a-workload](../stories/services/deploy-a-workload.md), [services/manage-a-service](../stories/services/manage-a-service.md), [services/see-libraries](../stories/services/see-libraries.md), [services/see-workloads](../stories/services/see-workloads.md), [services/watch-downloads](../stories/services/watch-downloads.md) |
| `Storage.dc.html`, `StorageDark.dc.html` | Storage: capacity, shares, mounts, disks, replication and backups | [storage/manage-disks](../stories/storage/manage-disks.md), [storage/manage-mounts](../stories/storage/manage-mounts.md), [storage/protect-with-backups](../stories/storage/protect-with-backups.md), [storage/replicate-shares](../stories/storage/replicate-shares.md), [storage/see-storage](../stories/storage/see-storage.md) |
| `Network.dc.html`, `NetworkDark.dc.html` | Network: routes, interfaces, router and DNS | [network/edit-dns](../stories/network/edit-dns.md), [network/manage-router](../stories/network/manage-router.md), [network/migrate-provider](../stories/network/migrate-provider.md), [network/see-interfaces](../stories/network/see-interfaces.md), [network/see-routes](../stories/network/see-routes.md) |
| `SystemDetail.dc.html`, `SystemDetailDark.dc.html` | System page: lean overview, then one tab per fact | [fleet/manage-ups-power](../stories/fleet/manage-ups-power.md), [plugins/install-a-plugin](../stories/plugins/install-a-plugin.md), [plugins/see-plugins](../stories/plugins/see-plugins.md), [systems/change-system-state](../stories/systems/change-system-state.md), [systems/check-sleep-and-resume](../stories/systems/check-sleep-and-resume.md), [systems/clean-up-disk](../stories/systems/clean-up-disk.md), [systems/open-a-system](../stories/systems/open-a-system.md), [systems/reboot-to-apply](../stories/systems/reboot-to-apply.md), [systems/restart-the-orca-daemon](../stories/systems/restart-the-orca-daemon.md), [systems/triage-an-unreachable-system](../stories/systems/triage-an-unreachable-system.md), [systems/wake-a-system](../stories/systems/wake-a-system.md), [systems/watch-a-workstation](../stories/systems/watch-a-workstation.md) |
| `ServiceDetail.dc.html`, `ServiceDetailDark.dc.html` | Service page: lean overview, routes, storage, users, backups, logs, settings | [services/control-a-service](../stories/services/control-a-service.md), [services/place-workloads](../stories/services/place-workloads.md), [systems/back-up-and-restore](../stories/systems/back-up-and-restore.md), [tools/run-a-tool-action](../stories/tools/run-a-tool-action.md) |
| `ServiceDetailPrivate.dc.html`, `ServiceDetailPrivateDark.dc.html` | Privacy mode: the toggle, what it masks, a service and a plan in privacy mode | none |
| `MediaBrowse.dc.html`, `MediaBrowseDark.dc.html` | Browse media, search and request, play where you have access | none |
| `MediaRequests.dc.html`, `MediaRequestsDark.dc.html` | My services: per-app sign-in (reveal, copy, rotate), how to connect, ranked paths; my requests | [accounts/manage-my-credentials](../stories/accounts/manage-my-credentials.md) |
| `Phone.dc.html`, `PhoneDark.dc.html` | Admin phone: Fleet tab, More and search | none |
| `UserPhone.dc.html`, `UserPhoneDark.dc.html` | Media user phone: More, request a title, my requests | none |
| `Accounts.dc.html`, `AccountsDark.dc.html` | Accounts: people and their access per app, secrets | [accounts/manage-app-users](../stories/accounts/manage-app-users.md), [accounts/manage-secrets](../stories/accounts/manage-secrets.md) |
| `Settings.dc.html`, `SettingsDark.dc.html` | Settings: notifications, plugins, rollouts and meerkat changes | [fleet/manage-rollouts](../stories/fleet/manage-rollouts.md), [fleet/sync-config-with-meerkat](../stories/fleet/sync-config-with-meerkat.md), [notifications/route-notifications](../stories/notifications/route-notifications.md), [plugins/set-plugin-settings](../stories/plugins/set-plugin-settings.md) |
| `SignIn.dc.html`, `SignInDark.dc.html` | Sign in, sign up and CLI sign-in hand-off | [accounts/hand-off-a-cli-sign-in](../stories/accounts/hand-off-a-cli-sign-in.md), [accounts/sign-in](../stories/accounts/sign-in.md), [accounts/sign-up](../stories/accounts/sign-up.md) |

### Canvas

| File | Shows |
| --- | --- |
| `canvas.json` | board placement and row titles on the design canvas |
| `support.js` | the design canvas runtime |
| `icon-*.svg` | each orca repo's `assets/icon.svg`, loaded by the boards |
