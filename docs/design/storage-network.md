# Storage, Network and Services

The design for peacock's Storage area ([#79](https://gitea.scottkey.me/argyle-labs/peacock/issues/79), [#80](https://gitea.scottkey.me/argyle-labs/peacock/issues/80)), Network area ([#81](https://gitea.scottkey.me/argyle-labs/peacock/issues/81), [orca#1578](https://gitea.scottkey.me/argyle-labs/orca/issues/1578)) and the service page that manages one service across every seam. The screens are real peacock routes rendering mock data from the shared journey fixtures. The boards are [`Services.dc.html`](boards/Services.dc.html), [`Storage.dc.html`](boards/Storage.dc.html), [`Network.dc.html`](boards/Network.dc.html) and [`ServiceDetail.dc.html`](boards/ServiceDetail.dc.html), and the stories are in [`docs/stories/storage`](../stories/storage), [`docs/stories/network`](../stories/network) and [`docs/stories/services/manage-a-service.md`](../stories/services/manage-a-service.md).

Run it with `npm run dev:mock` (from `ui/`), then open <http://127.0.0.1:12014/storage>, <http://127.0.0.1:12014/network> and <http://127.0.0.1:12014/services>. `dev:mock` answers `/api` from `ui/packages/app/e2e/journeys/fixtures.ts`, the same fixtures the web journeys and `journeys:mock-server` use. It starts signed in as `operator`, an admin. Vite loads the fixtures with a dynamic `import()` only when `PEACOCK_MOCK=1`, so `vite build` never reads them.

## Information architecture

- **One nav.** Services, Storage and Network are admin items in the Fleet section, beside Systems and Actions. Only the admin and super-admin roles see them (`navFor` in `src/lib/nav.ts`). A signed-in user without either role who opens one of their routes gets a "Needs admin" page (`screens/shared/AdminArea.svelte`); the server still enforces the role on every verb.
- **The service is the unit.** `/services/[id]` manages everything about one service: placement, network, routes, storage, the app's own objects, backups, health, logs and history. Storage and Network are the fleet-wide views of the same objects, so nothing is edited in two shapes.
- **Fleet view, then scoped view.** Each area is the fleet-wide view. A system shows the same screens filtered by `?system=<uuid>`. Detail screens use path params: `/storage/mounts/[id]`, `/network/entities/[id]`, `/network/migrate/[id]`, `/services/[id]`, `/logs/[id]`. Every href is built in `src/lib/proposed/targets.ts`.
- **Topology is the one view.** Disk health, mount source and failover state, replication pairs, route drift and service health are the facts the topology overlays read, from the same view models. A service node in topology links to `hrefOf({ kind: 'service', id })`; until the topology view lands, a service is reached from Services, from its routes (`Open the service`) and from its mounts.
- **Simple first.** Every screen opens with one server health badge, a headline, tiles and the attention list. Details, policy, providers, blocklists and upstreams sit one level deeper.
- **Every non-ok state comes with its remediation.** The headline counts attention items and links to them (`#attention`). Each item states what is wrong, the cause when orca knows it, and the remediation as server actions, primary first. Each action previews a plan.
- **Everything orca can change is editable.** Every object on these screens carries server actions to edit and delete it, and every list an action to create one, each saved through a plan. What stays read-only is listed under [Read-only fields](#read-only-fields).
- **Privacy mode.** Turn it on from the account menu. While it is on, a banner shows, and:
  - every `Ref` name renders as a stable alias keyed by its UUID (systems `node-N`, guests and services `media-N`, people `user N`, shares `share-N`), kept in local storage so an alias never changes between screens or reloads;
  - every address, FQDN, path, MAC, serial, mount option and typed phrase renders as `••••••`, a whole-token mask that hides shape and length;
  - plan titles, subjects, summaries, before and after, refusals, results and the typed phrase are masked the same way, because server text is structured (below).

| Area | Screen | Route | Story |
| --- | --- | --- | --- |
| Services | List, new, service | `/services`, `/services/new`, `/services/[id]` | [manage-a-service](../stories/services/manage-a-service.md) |
| Storage | Overview | `/storage` `?system=` | [see-storage](../stories/storage/see-storage.md) |
| Storage | Disks | `/storage/disks` `?system=` | [manage-disks](../stories/storage/manage-disks.md) |
| Storage | Mounts, mount | `/storage/mounts` `?system=`, `/storage/mounts/[id]` | [manage-mounts](../stories/storage/manage-mounts.md) |
| Storage | Replication | `/storage/replication` `?system=` | [replicate-shares](../stories/storage/replicate-shares.md) |
| Network | Routes, entity | `/network`, `/network/entities/[id]` | [see-routes](../stories/network/see-routes.md) |
| Network | Interfaces | `/network/interfaces` `?system=` | [see-interfaces](../stories/network/see-interfaces.md) |
| Network | Router | `/network/router` `?router=` | [manage-router](../stories/network/manage-router.md) |
| Network | DNS | `/network/dns` | [edit-dns](../stories/network/edit-dns.md) |
| Network | Migrate, migration | `/network/migrate`, `/network/migrate/[id]` | [migrate-provider](../stories/network/migrate-provider.md) |
| Any | Logs | `/logs/[id]` | linked from remediations and services |

## How the areas connect

One service is the unit. Storage and Network are fleet-wide views of the objects a service is built from, so each object is edited in one place and every other screen links to it.

```mermaid
flowchart LR
  subgraph Storage
    disk[Disk] --> share[Share]
    share --> mount[Mount<br/>ranked sources]
    repl[Replication pair] -. promote .-> rank[Source rank]
    rank --> mount
  end
  subgraph Network
    route[Route<br/>name · tailnet · address] --> dns[DNS record]
    route --> proxy[Proxy site + cert]
    route --> res[DHCP reservation<br/>port forward]
    route --> tail[Tailscale node]
  end
  subgraph Services
    svc[Service] --> place[Placement<br/>Proxmox · Docker]
    svc --> app[App users<br/>libraries]
    svc --> backup[Backups]
  end
  mount --> consumer[Consumers<br/>host · LXC · Docker · VM]
  consumer --> svc
  share -. sources are routes .-> route
  svc --> route
  svc --> mount
```

### The chains

| Chain | Read it as | Where you edit it |
| --- | --- | --- |
| Disk → share → mount → consumer | A disk lists what uses it; a mount lists every consumer: the host unit, LXC binds, Docker binds and VM guest mounts. | Storage · Disks, Storage · Mounts |
| Replication → source rank → remount | The server offers Promote only when the standby has caught up and nothing conflicts. Promotion ranks the standby first and remounts every placement. | Storage · Replication |
| Share source → route | A mount source is one of the share's routes. "Save order" previews the remount of every placement. | Storage · Mounts |
| Route → DNS, proxy, router, tailnet | A route is the generated `Route` plus its realization per context. A reservation, forward or record links to the route that owns it. | Network · Routes |
| Service → every seam | Creating or editing a service is one `ServiceSpec`, planned by `service.plan` into one composite plan. | Service page |

### Route order

Every list of paths, for admins and for media users, ranks the same way:

1. a name (FQDN);
2. the Tailscale name;
3. an address, only when no name exists.

The first enabled route is the default, and every set of instructions uses it. Each route shows where it works: LAN, tailnet or remote.

### One composite plan

A service plan groups its changes by seam and provider in dependency order: placement (Proxmox or Docker), network (OPNsense reservation), storage (export, mount, bind), routes (AdGuard rewrite, Caddy site and certificate, Tailscale node, Cloudflare only when the operator asks for a public name), the app (the plugin's users and libraries) and backups. If any step fails, orca undoes the applied steps in reverse order.

Every guarded action renders the same plan (`screens/shared/PlanView.svelte`): the risk and the role it needs, the changes grouped by seam with before and after, refusals, the rollback or what is permanent, the expiry, and a typed phrase for destructive changes. `plan.apply` executes it.

## Contract

The OpenAPI spec is the only contract. The types the design needs and orca lacks are in `ui/packages/app/src/lib/proposed/`, one verb map in `client.ts` called through the generated hey-api client. When orca ships them, they move into the spec and `src/lib/proposed/` is deleted.

Conventions the proposed types follow:

- **Every entity has a UUID `id`**, including interfaces, VLANs, reservations, forwards, rules, WANs, VPNs, blocklists, upstreams, providers, disk uses, flow links, mount contexts, endpoints, folders, conflicts, plan changes and refusals. Arguments take ids, never names.
- **References are `Ref { id, kind, name }`**, never a name string, so privacy mode can alias them.
- **Enums, not loose strings**, for every closed set (states, kinds, intents, risks, error codes).
- **One timestamp convention:** epoch milliseconds in fields named `*At: number`, as the generated types do.
- **Server free text is structured.** Every headline, title, cause, reason, summary and result is a `Text`: an array of `{ text }`, `{ ref }` and `{ addr }` segments. The client renders it and masks the `ref` and `addr` segments in privacy mode, and composes no copy of its own about server state.
- **Routes are the generated `Route`.** `RouteRow` and `RouteInput` extend it, keeping `kind` exactly as generated (a string) along with `scheme`, `path`, `enabled`, `lastSeenAt`, `register`, `source` and `kindLabel`. `route.plan` sends the full route set with every field, any number of routes per kind, keyed by id (`null` for a new route).
- **Allowed actions gate every control** (orca#1276), the same shape everywhere: `AllowedAction { id, kind, label, ariaLabel, intent, available, reason, opens }`, where `opens` is a plan, a server form (`FormField[]` with server defaults), an editor or a link. The client never decides whether an action applies; an unavailable action shows the server's reason. `action.plan { actionId, values }` previews any action as a plan.
- **Remediation** is `Remediation { id, health, title, cause, actions }`, attached to every attention item (`Attention` adds the target) and to the degraded entity.
- **One error body**, `{ code, error, field? }`, with `code` an enum. A `field` error shows next to that field; any other error shows as a page-level `role="alert"`, also after the screen has loaded.
- **The typed confirmation phrase comes from the server** (`confirmation.phrase`) and is the stable by-id device path for a disk (`/dev/disk/by-id/…`). The server compares it.

### One plan type

`Plan` (`proposed/plan.ts`) supersedes orca's `ExecutionPlan` and extends `PlannedChange` (`client/types.gen.ts`) rather than adding a second plan shape:

- `Plan` keeps `ExecutionPlan`'s `tool`, `dryRun` and `detailed`, and replaces its `summary: string` with structured `title` and `summary`, and its `changes` with `PlanChange[]`. It adds `id`, `risk`, `role`, `refusals`, `confirmation`, `rollback`, `permanent` and `expiresAt`. `howToExecute` and `inputs` give way to `plan.apply { planId, confirmation }`.
- `PlanChange extends PlannedChange`: `target` stays the addressable string, `action` narrows to `add | change | remove | keep`, and it adds `id`, `provider`, `group`, `subject`, `summary`, `before` and `after`.
- A dry run of any gated verb returns this `Plan`; one renderer and one apply serve every verb.

Migration items whose status is `stays_on_source` are capability results of the export, not plan refusals: a plan refusal blocks that plan, while an item that stays on the source is reported, gets a remediation, and does not block staging.

## Read-only fields

Every value orca can change is editable through an action. These stay read-only, with the reason:

- **Disks:** model, serial, size, media, by-id path and every SMART fact are hardware facts; the role follows from pool membership, which changes through Add to a pool, Replace and Format.
- **Mounts:** health, per-source state and latency, effective mounts and the timeline are observed state; the timeline is history.
- **Replication:** state, files behind, last sync, verify results and conflict versions are observed state.
- **Routes:** realization per context is observed; it changes by editing the route or repairing drift. `source` and `lastSeenAt` are how and when orca learned the route.
- **Interfaces:** state, speed, MAC and carrier are link facts; carried routes follow from the routes.
- **Router:** capabilities are the provider's; WAN latency and loss, lease counts and tunnel health are observed.
- **DNS:** checker answers are observed resolution; a route-owned record changes on its route (its action links there).
- **Migration:** stages and item mapping are the export's results; they change by staging, cutting over and rolling back.
- **Services:** realization of each route, mount health and history are observed; the audit id is a record.

## Backend gaps

| Need | Verbs the design calls | Tracked |
| --- | --- | --- |
| Storage overview view model with remediations | `storage.overview` | [orca#1589](https://gitea.scottkey.me/argyle-labs/orca/issues/1589), peacock #80 |
| Disk inventory, remediation and guarded actions (Unraid, Proxmox, Linux) | `storage.disk.list`, `action.plan` | [orca#1585](https://gitea.scottkey.me/argyle-labs/orca/issues/1585), [orca#703](https://gitea.scottkey.me/argyle-labs/orca/issues/703), peacock #80 |
| Mount view: consumers in every context, per-source state, history | `storage.mount.summary`, `storage.mount.view`, `storage.mount.probe` | [orca#1586](https://gitea.scottkey.me/argyle-labs/orca/issues/1586), peacock #79 |
| Share source ranking, equivalent sources, manual failover | `storage.mount.rank`, `action.plan` | [orca#1587](https://gitea.scottkey.me/argyle-labs/orca/issues/1587), [orca#1506](https://gitea.scottkey.me/argyle-labs/orca/issues/1506), peacock #79 |
| Replication: status with the reason it is behind, conflicts per file, verify, promote, pause, the editor and its plan | `storage.replication.summary`, `storage.replication.editor`, `storage.replication.plan`, `action.plan` | [orca#1588](https://gitea.scottkey.me/argyle-labs/orca/issues/1588), [orca#339](https://gitea.scottkey.me/argyle-labs/orca/issues/339), peacock #80 |
| Plan: one type, typed confirmation, refusals, expiry, one apply | `plan.apply`, `action.plan` | [orca#1590](https://gitea.scottkey.me/argyle-labs/orca/issues/1590), [orca#1276](https://gitea.scottkey.me/argyle-labs/orca/issues/1276) |
| Routes with observed realization state (drift) | `route.index`, `route.view`, `route.plan` | [orca#1591](https://gitea.scottkey.me/argyle-labs/orca/issues/1591), [orca#1578](https://gitea.scottkey.me/argyle-labs/orca/issues/1578), peacock #81 |
| Host interfaces with guarded edits and rollback | `network.interface.list`, `action.plan` | [orca#1578](https://gitea.scottkey.me/argyle-labs/orca/issues/1578) |
| Router-config seam with capabilities and every object editable | `network.router.view`, `action.plan` | [orca#1578](https://gitea.scottkey.me/argyle-labs/orca/issues/1578), [orca#1497](https://gitea.scottkey.me/argyle-labs/orca/issues/1497) |
| DNS seam and split-horizon checker | `dns.view`, `dns.resolve`, `action.plan` | [orca#1578](https://gitea.scottkey.me/argyle-labs/orca/issues/1578), [orca#428](https://gitea.scottkey.me/argyle-labs/orca/issues/428) |
| Provider migration with server-listed active migrations | `network.migration.options`, `.plan`, `.view`, `action.plan` | [orca#1578](https://gitea.scottkey.me/argyle-labs/orca/issues/1578) |
| Services as the unit: one spec, one composite plan, a plugin app-section schema | `service.list`, `service.view`, `service.draft`, `service.plan` | the services epic, [orca#1578](https://gitea.scottkey.me/argyle-labs/orca/issues/1578), [orca#1591](https://gitea.scottkey.me/argyle-labs/orca/issues/1591), [orca#1590](https://gitea.scottkey.me/argyle-labs/orca/issues/1590), [orca#1554](https://gitea.scottkey.me/argyle-labs/orca/issues/1554) |
| Logs for a subject | `log.view` | [orca#1276](https://gitea.scottkey.me/argyle-labs/orca/issues/1276) |
| Push for every screen | `/api/subscribe` topics for storage, route and service changes | [orca#1276](https://gitea.scottkey.me/argyle-labs/orca/issues/1276) |
| Server-filtered nav and allowed actions | allowed-actions object | [orca#1276](https://gitea.scottkey.me/argyle-labs/orca/issues/1276) |
| Plugin work behind the seams | proxmox disks, ZFS, LVM and SMART; unraid array and disk verbs; new openwrt, cloudflare and audiobookshelf plugins | [orca#1585](https://gitea.scottkey.me/argyle-labs/orca/issues/1585), [orca#1578](https://gitea.scottkey.me/argyle-labs/orca/issues/1578) |

## Open decisions for the user

1. **Scope tier.** Every story here stays `post-mvp`, and `lint:scope` warns that they are built on web before an earlier tier is complete. Keep post-mvp, or move them?
2. **Baseline storage.** Each web step commits eight PNG baselines (two themes by four viewports). Commit only light and dark phone? This round re-captured only the steps its changes broke and added none for new journeys.
3. **iOS and Android.** The native paths are `pending` with an exception to the peacock issue. File native issues per story now, or once the design is approved?
4. **Structured server text.** The proposed types carry free text as `{ text | ref | addr }` segments so privacy mode can mask it. Accept this as the server contract for every headline, cause, reason, summary and result?
5. **`dev:mock`.** The one-nav rule says peacock has no mocks; `dev:mock` serves the journey fixtures for this local review. Keep it as a review tool, or remove it once the design is approved?
