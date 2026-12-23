# Storage and Network

The design for peacock's Storage area ([#79](https://gitea.scottkey.me/argyle-labs/peacock/issues/79), [#80](https://gitea.scottkey.me/argyle-labs/peacock/issues/80)) and Network area ([#81](https://gitea.scottkey.me/argyle-labs/peacock/issues/81), [orca#1578](https://gitea.scottkey.me/argyle-labs/orca/issues/1578)). The screens are real peacock routes rendering mock data from the shared journey fixtures. The board is [`StorageNetwork.dc.html`](boards/StorageNetwork.dc.html), and the stories are in [`docs/stories/storage`](../stories/storage) and [`docs/stories/network`](../stories/network).

Run it with `npm run dev:mock` (from `ui/`), then open <http://127.0.0.1:12014/storage> and <http://127.0.0.1:12014/network>. `dev:mock` answers `/api` from `ui/packages/app/e2e/journeys/fixtures.ts`, the same fixtures the web journeys and `journeys:mock-server` use. It starts signed in as `operator`, an admin.

## Information architecture

- **One nav.** Storage and Network are admin items in the Fleet section, beside Systems and Actions. Only admin and super-admin roles see them (`navFor` in `src/lib/nav.ts`), and there is no separate admin shell.
- **Fleet view, then scoped view.** Each area is the fleet-wide view. A system or service shows the same screens filtered by `?system=<uuid>`, or `?id=<uuid>` for a mount or a route entity. When system detail becomes a topology overlay, it embeds these screens with that filter. The design adds no per-system top-level routes.
- **Topology is the one view.** Disk health, mount source and failover state, replication pairs and route drift are the facts the topology overlays read. The same view models feed both.
- **Simple first.**
  - Every screen opens with one server health badge, a headline, tiles and the one-click actions for what needs attention.
  - Details, policy, providers, blocklists and upstreams sit one level deeper, behind "Details" or "Advanced".
- **Privacy mode.** Turn it on from the account menu.
  - While it is on, a banner shows and every address, FQDN, MAC, serial and mount option is masked in the render layer (`screens/shared/Addr.svelte`).

| Area | Screen | Route | Story |
| --- | --- | --- | --- |
| Storage | Overview | `/storage` `?system=` | [see-storage](../stories/storage/see-storage.md) |
| Storage | Disks | `/storage/disks` `?system=` | [manage-disks](../stories/storage/manage-disks.md) |
| Storage | Mounts, mount | `/storage/mounts` `?system=`, `/storage/mount?id=` | [manage-mounts](../stories/storage/manage-mounts.md) |
| Storage | Replication | `/storage/replication` `?system=` | [replicate-shares](../stories/storage/replicate-shares.md) |
| Network | Routes, entity | `/network`, `/network/entity?id=` | [see-routes](../stories/network/see-routes.md) |
| Network | Interfaces | `/network/interfaces?system=` | [see-interfaces](../stories/network/see-interfaces.md) |
| Network | Router | `/network/router?router=` | [manage-router](../stories/network/manage-router.md) |
| Network | DNS | `/network/dns` | [edit-dns](../stories/network/edit-dns.md) |
| Network | Migrate | `/network/migrate` | [migrate-provider](../stories/network/migrate-provider.md) |

## How the areas connect

- **Disks → shares → mounts → consumers.**
  - A disk lists the pools, shares, mounts and guests that use it.
  - The overview draws the chain for each share.
  - A mount lists every consumer: the host unit, LXC `mpN` binds, Docker binds and VM guest mounts.
- **Mount sources are the share's routes.** `MountView.routes` derives a mount's sources from `shares.routes`, so ranking is a share operation. "Save order" previews the remount of every placement of the share under its `RemountAggression`.
- **Replication promotion drives ranking.** Promote waits for `ReplicationStatus.healthy` (the existing failover gate), ranks the standby first on the share, and remounts every placement. The mount timeline records the re-rank.
- **Sources and services are reached by routes.** A storage server's `lan_v4` and `fqdn` routes are the same `Route` values the Network area realizes in DNS, the proxy, the router and the tailnet. A DHCP reservation or port forward links to the entity whose route owns it.
- **One plan for every guarded action.** Disk format, source ranking, failover, context binds, permission repair, promotion, route edits, MTU changes, DNS records and migration cut-over all render the same server Plan (`screens/shared/PlanView.svelte`), which shows:
  - the risk and the role it needs;
  - its steps per provider, with before and after;
  - any refusals, and the rollback;
  - a typed phrase, for destructive steps.

  `plan.apply` executes it.

## Contract

The OpenAPI spec is the only contract. The types the design needs and orca lacks are in `ui/packages/app/src/lib/proposed/`, one verb map in `client.ts` called through the generated hey-api client. When orca ships them, they move into the spec and `src/lib/proposed/` is deleted.

Where the screens use existing types, they use the generated ones: `MountHealth`, `RemountAggression` and the `Route` kinds.

## Backend gaps

| Need | Verbs the design calls | Tracked |
| --- | --- | --- |
| Storage overview view model | `storage.overview` | [orca#1589](https://gitea.scottkey.me/argyle-labs/orca/issues/1589), peacock #80 |
| Disk inventory and guarded actions (Unraid, Proxmox, Linux) | `storage.disk.list`, `storage.disk.plan` | [orca#1585](https://gitea.scottkey.me/argyle-labs/orca/issues/1585), [orca#703](https://gitea.scottkey.me/argyle-labs/orca/issues/703), peacock #80 |
| Mount view: consumers in every context, per-source state, history | `storage.mount.summary`, `storage.mount.view`, `storage.mount.context.plan` | [orca#1586](https://gitea.scottkey.me/argyle-labs/orca/issues/1586), peacock #79 |
| Share source ranking, equivalent sources, probe, manual failover | `storage.mount.rank`, `storage.mount.probe`, `storage.mount.failover` | [orca#1587](https://gitea.scottkey.me/argyle-labs/orca/issues/1587), [orca#1506](https://gitea.scottkey.me/argyle-labs/orca/issues/1506), peacock #79 |
| Permission repair as a plan | `storage.mount.repair` over `storage.share.repair-permissions` | [orca#1586](https://gitea.scottkey.me/argyle-labs/orca/issues/1586), [orca#1590](https://gitea.scottkey.me/argyle-labs/orca/issues/1590) |
| Replication: status, conflicts, verify, promote | `storage.replication.summary`, `.verify`, `.conflict.resolve`, `.promote` | [orca#1588](https://gitea.scottkey.me/argyle-labs/orca/issues/1588), [orca#339](https://gitea.scottkey.me/argyle-labs/orca/issues/339), peacock #80 |
| Plan: typed confirmation, refusals, one apply | `plan.apply` | [orca#1590](https://gitea.scottkey.me/argyle-labs/orca/issues/1590), [orca#1276](https://gitea.scottkey.me/argyle-labs/orca/issues/1276) |
| Routes with observed realization state (drift) | `route.index`, `route.view`, `route.plan`, `route.repair` | [orca#1591](https://gitea.scottkey.me/argyle-labs/orca/issues/1591), [orca#1578](https://gitea.scottkey.me/argyle-labs/orca/issues/1578), peacock #81 |
| Host interfaces with guarded edits and rollback | `network.interface.list`, `network.interface.plan` | [orca#1578](https://gitea.scottkey.me/argyle-labs/orca/issues/1578) |
| Router-config seam with capabilities | `network.router.view` | [orca#1578](https://gitea.scottkey.me/argyle-labs/orca/issues/1578), [orca#1497](https://gitea.scottkey.me/argyle-labs/orca/issues/1497) |
| DNS seam and split-horizon checker | `dns.view`, `dns.resolve`, `dns.record.plan` | [orca#1578](https://gitea.scottkey.me/argyle-labs/orca/issues/1578), [orca#428](https://gitea.scottkey.me/argyle-labs/orca/issues/428) |
| Provider migration | `network.migration.options`, `.plan`, `.view`, `.stage`, `.cutover`, `.rollback` | [orca#1578](https://gitea.scottkey.me/argyle-labs/orca/issues/1578) |
| Push for every screen | `/api/subscribe` topics for storage and route changes | [orca#1276](https://gitea.scottkey.me/argyle-labs/orca/issues/1276) |
| Server-filtered nav and allowed actions | allowed-actions object | [orca#1276](https://gitea.scottkey.me/argyle-labs/orca/issues/1276) |
| Plugin work behind the seams | proxmox disks, ZFS, LVM and SMART; unraid array and disk verbs; new openwrt and cloudflare plugins | [orca#1585](https://gitea.scottkey.me/argyle-labs/orca/issues/1585), [orca#1578](https://gitea.scottkey.me/argyle-labs/orca/issues/1578) |
