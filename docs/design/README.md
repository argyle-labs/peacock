# Design

The approved screens for every user story, kept beside the stories they build, shared by every orca client: web (peacock), iOS and Android.

- `boards/` holds one design-canvas file per screen. Each story has an anchor on its board, and every story in [docs/stories](../stories/README.md) links to it on its `Design:` line.
- Every board has a dark twin, `<Board>Dark.dc.html`, on a navy background. Main, AdminHome, MediaBrowse, MediaRequests, UserPhone and SignIn are dark by design, so their twins are wrapper pages that import the board with the dark palette. Dashboard, Topology, Network, SystemDetail, ServiceDetail, ServiceDetailPrivate, Phone and Journeys have light backgrounds, so their twins are full dark copies that keep the same story anchors.
- Desktop screens are 1440 pixels wide and phone frames 390 by 844. Each board's canvas size and place on the design canvas are in `canvas.json`.
- A board with no story in the table below is a reference screen: it shows the design language and has no story built from it yet.
- Every board opens from a checkout: the design canvas reads the files in `boards/` and `./support.js`, its runtime, beside them. Open any board in a browser from a static file server rooted at `boards/`. `docs/design` is the only home of the boards.
- [consolidation.md](consolidation.md) holds the decisions behind these boards (design v1).
- A story is built on every platform from its design: the web screen and its Storybook story, the iOS and Android screens, then the journeys.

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
| `Dashboard.dc.html`, `DashboardDark.dc.html` | Dashboard: fleet CPU, memory, disk, stopped services, updates, media | [fleet/roll-out-an-update](../stories/fleet/roll-out-an-update.md) |
| `Topology.dc.html`, `TopologyDark.dc.html` | Topology tree: network, switch, cluster, machines | [fleet/see-topology](../stories/fleet/see-topology.md), [systems/see-systems](../stories/systems/see-systems.md) |
| `Network.dc.html`, `NetworkDark.dc.html` | Network list | none |
| `SystemDetail.dc.html`, `SystemDetailDark.dc.html` | System page | [fleet/manage-ups-power](../stories/fleet/manage-ups-power.md), [plugins/install-a-plugin](../stories/plugins/install-a-plugin.md), [plugins/see-plugins](../stories/plugins/see-plugins.md), [systems/change-system-state](../stories/systems/change-system-state.md), [systems/check-sleep-and-resume](../stories/systems/check-sleep-and-resume.md), [systems/clean-up-disk](../stories/systems/clean-up-disk.md), [systems/open-a-system](../stories/systems/open-a-system.md), [systems/reboot-to-apply](../stories/systems/reboot-to-apply.md), [systems/restart-the-orca-daemon](../stories/systems/restart-the-orca-daemon.md), [systems/triage-an-unreachable-system](../stories/systems/triage-an-unreachable-system.md), [systems/wake-a-system](../stories/systems/wake-a-system.md), [systems/watch-a-workstation](../stories/systems/watch-a-workstation.md) |
| `ServiceDetail.dc.html`, `ServiceDetailDark.dc.html` | Guest + service page: storage, routes, live streams | [services/adopt-a-service](../stories/services/adopt-a-service.md), [services/control-a-service](../stories/services/control-a-service.md), [services/place-workloads](../stories/services/place-workloads.md), [systems/back-up-and-restore](../stories/systems/back-up-and-restore.md), [tools/run-a-tool-action](../stories/tools/run-a-tool-action.md) |
| `ServiceDetailPrivate.dc.html`, `ServiceDetailPrivateDark.dc.html` | Privacy mode · guest + service page | none |
| `Main.dc.html`, `MainDark.dc.html` | Home · notifications + search | [notifications/work-the-inbox](../stories/notifications/work-the-inbox.md) |
| `AdminHome.dc.html`, `AdminHomeDark.dc.html` | Admin Home with approvals | [notifications/approve-a-plan](../stories/notifications/approve-a-plan.md) |
| `MediaBrowse.dc.html`, `MediaBrowseDark.dc.html` | Browse media | none |
| `MediaRequests.dc.html`, `MediaRequestsDark.dc.html` | My services & requests | none |
| `Phone.dc.html`, `PhoneDark.dc.html` | Admin phone | none |
| `UserPhone.dc.html`, `UserPhoneDark.dc.html` | Standard user phone | none |
| `Journeys.dc.html`, `JourneysDark.dc.html` | Journeys · step by step | none |
| `SignIn.dc.html`, `SignInDark.dc.html` | Sign in, sign up and CLI sign-in hand-off, desktop and phone | [accounts/hand-off-a-cli-sign-in](../stories/accounts/hand-off-a-cli-sign-in.md), [accounts/sign-in](../stories/accounts/sign-in.md), [accounts/sign-up](../stories/accounts/sign-up.md) |
| `StorageNetwork.dc.html`, `StorageNetworkDark.dc.html` | Services, Storage and Network: where each screen sits and how they connect | [network/edit-dns](../stories/network/edit-dns.md), [network/manage-router](../stories/network/manage-router.md), [network/migrate-provider](../stories/network/migrate-provider.md), [network/see-interfaces](../stories/network/see-interfaces.md), [network/see-routes](../stories/network/see-routes.md), [services/manage-a-service](../stories/services/manage-a-service.md), [storage/manage-disks](../stories/storage/manage-disks.md), [storage/manage-mounts](../stories/storage/manage-mounts.md), [storage/replicate-shares](../stories/storage/replicate-shares.md), [storage/see-storage](../stories/storage/see-storage.md) |
| `Product.dc.html`, `ProductDark.dc.html` | The product on generic seams: topology, workloads, deploy, backups, users, libraries, downloads, notifications, secrets, plugins, rollouts and meerkat changes | [accounts/manage-app-users](../stories/accounts/manage-app-users.md), [accounts/manage-secrets](../stories/accounts/manage-secrets.md), [fleet/browse-topology](../stories/fleet/browse-topology.md), [fleet/manage-rollouts](../stories/fleet/manage-rollouts.md), [fleet/sync-config-with-meerkat](../stories/fleet/sync-config-with-meerkat.md), [notifications/route-notifications](../stories/notifications/route-notifications.md), [plugins/set-plugin-settings](../stories/plugins/set-plugin-settings.md), [services/deploy-a-workload](../stories/services/deploy-a-workload.md), [services/see-libraries](../stories/services/see-libraries.md), [services/see-workloads](../stories/services/see-workloads.md), [services/watch-downloads](../stories/services/watch-downloads.md), [storage/protect-with-backups](../stories/storage/protect-with-backups.md) |

### Canvas

| File | Shows |
| --- | --- |
| `canvas.json` | board placement and row titles on the design canvas |
| `support.js` | the design canvas runtime |
| `icon-*.svg` | each orca repo's `assets/icon.svg`, loaded by the boards |
