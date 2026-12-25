# Data contract: what each screen gets from orca

The web proof of concept on `poc/web` is built to one rule: the client gets only what it draws and what it needs to act, and every decision is made by orca. iOS, Android and web each build their own UI from the same view models, so nothing here assumes a browser.

Every view model is a real orca verb at `POST /api/v1/<verb>`, in orca's OpenAPI, built from data orca already has: the topology, service instances, mounts and shares, backups, accounts, media apps, notifications, secret references, plugins, the config source and rollouts. All of them live in `projects/views` on orca `feat/view-apis`. A view whose seam is not built yet answers a typed error, `unavailable` with code `view.not_implemented`, naming the issue that builds it. The screen shows that message. No fake data ships.

### Real or not built yet

| Screen | Verbs | State | Source of the data |
| --- | --- | --- | --- |
| Home | `home.view` | Real | one home for everyone: the person's apps; admins also get what waits for approval (`action.list`, the held config plan) and the fleet as charts |
| Your apps | `account.credentials`, `account.credential.reveal`, `account.credential.rotate` | Real | the app accounts owned by the signed-in person (`account.credential.list`), sign-in steps per app, and every path ranked FQDN, then Tailscale name, then IP. Reveal and rotate are owner-only in core and audited; rotate is a plan through `action.plan` and `plan.apply` |
| Nav and search | `nav.view`, `nav.search` | Real | orca's own nav definition, role-filtered |
| Topology | `topology.view`, `topology.node` | Real | `system.topology`: clusters, systems, and every reported VM, LXC, container and stack |
| Workloads | `workload.overview`, `workload.view` | Real | the same claims, grouped by the system that runs them. Runtime capabilities wait on the workload seam ([orca#1618](https://gitea.scottkey.me/argyle-labs/orca/issues/1618)) |
| Services | `service.overview`, `service.view` | Real | `service.instance.list`: where each runs and its routes |
| Storage overview | `storage.overview` | Real | `storage.mount.list`, `storage.share.list`, and each system's fullest disk from the roster |
| Mounts | `storage.mount.summary`, `storage.mount.view` | Real | `storage.mount.list` and `storage.share.list` |
| Backups | `backup.overview` | Real | `backup.list` |
| Users | `account.overview` | Real | `account.list` |
| Libraries | `library.overview` | Real | `media.list` |
| Notifications | `notify.overview` | Real | `notify.list` |
| Secrets | `secret.overview` | Real | `secrets.list`, references only |
| Plugins | `plugin.overview`, `plugin.view` | Real | `plugin.list` |
| Config changes | `change.overview` | Real | `config.source.status` (#1629): repo, head, applied commit and held plan |
| Rollouts | `rollout.overview` | Real | `rollout.list` |
| Logs | `log.view` | Real for systems | `system.logs` on the system it names; other subjects come with their seams |
| Plans | `plan.apply` | Real | `dispatch::plan_store` (#1631) |
| Deploy, New service | `draft.open`, `draft.update`, `draft.plan` | Not built | needs ServiceSpec composition ([orca#1602](https://gitea.scottkey.me/argyle-labs/orca/issues/1602)) and DeployProvider matching ([orca#1618](https://gitea.scottkey.me/argyle-labs/orca/issues/1618)) |
| Actions | `action.plan` | Real | plans an action a view offered with that verb's own dry run; `plan.apply` runs exactly that plan |
| Disks | `storage.disk.list` | Not built | no provider reports a disk inventory ([orca#1585](https://gitea.scottkey.me/argyle-labs/orca/issues/1585)) |
| Mount ranking and probes | `storage.mount.rank`, `storage.mount.probe` | Not built | not verbs on the storage seam ([orca#1587](https://gitea.scottkey.me/argyle-labs/orca/issues/1587)) |
| Replication | `storage.replication.summary` | Real | `storage.replication.list`: engine, members and folder. Sync state shows as not reported until an engine adapter reports it |
| Replication editing | `storage.replication.editor`, `.plan` | Not built | no engine adapter declares its capabilities or applies an edited spec ([orca#1588](https://gitea.scottkey.me/argyle-labs/orca/issues/1588)) |
| Routes | `route.index`, `route.view` | Real | `service.instance.list` routes, with the realizers registered for each kind |
| Route editing | `route.plan` | Not built | no verb writes an entity's routes with a dry run ([orca#1591](https://gitea.scottkey.me/argyle-labs/orca/issues/1591)) |
| Interfaces, router, DNS, migration | `network.*`, `dns.*` | Not built | the network and dns seams ([orca#1627](https://gitea.scottkey.me/argyle-labs/orca/issues/1627)) |
| Downloads | `acquire.overview` | Not built | the acquire and download seams ([orca#1623](https://gitea.scottkey.me/argyle-labs/orca/issues/1623)) |

Every non-ok state carries its cause and remedies. A remedy is a link to where it is fixed, or a plan when the fixing verb has a dry run (`backup.run`, `account.credential.rotate`); a plan opens through `action.plan` and runs through `plan.apply`. Dashboards get `breakdown` blocks (proportions) and `series` blocks (usage over time) to chart.

Run it locally: see [Running it](#running-it).

## Totals

- **43 verbs, 25 view models.**
  - 13 screens draw the one generic `SeamPage`.
  - Topology draws `TopologyView`.
  - Deploy and New service draw `Draft`.
  - Storage, network and services keep 19 purpose-built view models.
- **Allowed actions in the fixtures:** 927, by what they open:
  - `plan`: 570;
  - `form`: 261;
  - `link`: 67;
  - `editor`: 24;
  - `draft`: 5.

  Each one is server-built and role-filtered, and each `plan` or `form` ends in one `Plan` that `plan.apply` runs.
- **Real today:** sign-in, `system.list` and `system.health` (Systems), Actions and Releases.
- **Mocked:** every view model below. Its issue is listed per screen.
- **Removed from the client in this pass:** see [What moved to the server](#what-moved-to-the-server).

## Shared primitives

Every view model is built from these. A native client implements each once.

| Type | Fields | Why the client needs it |
| --- | --- | --- |
| `Ref` | `id: Uuid`, `kind: RefKind`, `name` | Draws a name. `kind` is the privacy-alias prefix. `id` keeps aliases stable and addresses the object in links and actions. |
| `Text` | `Segment[]`: `{text}`, `{ref}` or `{addr}` | All copy is server wording. Refs and addresses stay separate so privacy mode can alias names and mask addresses without parsing strings. |
| `Status` | `label`, `tone` | A badge: the server's word and a closed tone enum (`neutral`, `success`, `warning`, `error`, `info`, `accent`). This replaces every per-domain state enum and every client label table. |
| `Health` | `ok`, `warn`, `critical`, `unknown` | Header and tile health. |
| `Fact` | `id`, `label`, `value: Text` | A label/value row. |
| `Tile` | `id`, `label`, `value: Text`, `health`, `target` | A summary tile. `target` is where it links. |
| `Target` | `kind: TargetKind`, `id` | Where a link goes, as a closed enum. Each platform maps it to its own route, so the server names a destination, never a URL. |
| `AllowedAction` | `id`, `label`, `ariaLabel`, `intent`, `available`, `reason`, `opens` | Only actions the caller may take. An unavailable one carries the server's reason. `opens` says what the client shows next: `plan` (preview at once), `form` (server fields, then preview), `draft` (server wizard), `editor` (a purpose-built editor) or `link`. |
| `Remediation` / `Attention` | `id`, `health`, `title`, `cause`, `actions` (`Attention` adds `target`) | Every non-ok state: what is wrong, why, and fixes that open plans. |
| `DeclaredSource` | `path`, `commit`, `changedAt`, `drift: Status \| null` | Where a declared object lives in meerkat and which commit last changed it. |
| `FormField` | `id`, `label`, `kind`, `value`, `required`, `options`, `columns`, `help`, `behaviors` | A server-defined input. `kind` is one of `text`, `number`, `select`, `choice`, `toggle`, `list`, `rows`, `path`, `secret_ref` or `secret`. `behaviors`: `masked` (masked in privacy mode), `refresh` (ask the server again on change). |
| `FieldOption` | `value`, `label`, `summary`, `available`, `reason` | A choice. An unavailable option names why. |
| `Plan` | `id`, `title`, `summary`, `risk: Status`, `confirmIntent`, `role`, `groups[{id, title, changes[{id, badge, provider, subject, summary, before, after}]}]`, `refusals`, `confirmation`, `rollback`, `permanent`, `config`, `origin`, `expiresAt` | Everything needed to decide and confirm, already grouped and worded. `config` names the meerkat file the plan writes. `origin` names the merge it came from. `expiresAt` drives the local countdown. |
| `PlanApplyOutput` | `planId`, `result: Text`, `auditId`, `config`, `created` | The outcome. `config` is the meerkat commit. `created` links to a new object. |
| `ApiErrorBody` | orca's `OrcaError`: `kind`, `message`, `code?`, `field?` | The client shows `message`, places it at `field`, and branches only on `kind` (`forbidden`) and the stable code `plan.expired`. |

### SeamPage, the generic screen

`SeamPage {title, subtitle, health, headline, tiles, attention, blocks, actions}`, where each block is one of:

- `rows {id, title, rows, empty, actions}`;
- `facts {id, title, facts, actions}`;
- `capabilities {id, title, capabilities[{id, label, status, detail}]}`;
- `stages {id, title, stages[{id, title, status, detail}]}`.

`Row {id, name, summary, status, badges, progress, link, source, remediation, actions}`, where `progress {percent, label}` is computed by the server.

One renderer draws all 13 seam screens. A native app may lay a block out however suits the platform, keyed by `block.id`.

### Draft, the server-driven wizard

```
Draft {id, title, step, steps[{id, label, reachable, providers, fields}], values, problems[{field, message}], next {step, label} | null, back {step, label} | null, preview: string | null}
```

The draft verbs:

- `draft.open {draft, subjectId, step}`;
- `draft.update {draftId, values, step}`, sent on Next, Back, a step click, or a change to a `refresh` field;
- `draft.plan {draftId, values, step}`.

The server owns all of these:

- step order and which steps are reachable;
- defaults;
- which fields exist (conditional fields);
- option availability and its reasons;
- validation of a step, all problems at once;
- button wording.

The client keeps only the values typed since the last request.

`ServiceSpec` and the deploy spec stay server-side. No client knows their shape.

### Nav

`nav.view` → `NavView {sections[{id, label, items[{id, label, icon, target, children}]}]}`, filtered by role. `children` are the area tabs (Storage, Network).

`nav.search {query}` → `NavResults {results, empty}`, ranked by the server.

## Screens

The **Mocked by** column gives the orca issue that will serve the view model.

### Topology (`/topology`) · [orca#1619](https://gitea.scottkey.me/argyle-labs/orca/issues/1619)

- `topology.view {filterId}` → `TopologyView {health, headline, attention, filters[{id, label, current}], roots[TopologyNode]}`.
  - `TopologyNode {id, ref, kindLabel, status, summary, children}` gives the node-link tree, physical placement first.
  - Filters and the filtered tree are server-side.
- `topology.node {nodeId}` → a `SeamPage` detail with facts and links: Open workload, Open in Storage, Open its workloads, Show only this.
- **Seam:** host and cluster, plus `system.topology`.
- **Meerkat:** the topology is observed, not declared. Placement is declared per workload.
- **Sensitive:** names and addresses are `Ref`/`addr` segments, so privacy mode aliases and masks them.

### Workloads (`/workloads`, `/workloads/[id]`) · [orca#1618](https://gitea.scottkey.me/argyle-labs/orca/issues/1618)

- `workload.overview {systemId}`: a `SeamPage`.
  - Tiles: running, stopped, providers.
  - One `rows` block per target the server names (`frigg · Proxmox`, `Cloudflare · ronin`).
  - Each row: name, a runtime summary, state `Status`, a provider badge, its meerkat source and power actions.
  - The page action is Deploy.
- `workload.view {workloadId}`: a `SeamPage`.
  - Facts: runs on, runs as, provider, from, resources, address, declared in.
  - A `capabilities` block from the provider's `WorkloadCapability`s, each with a status and what it means on this runtime.
  - Snapshots only where the runtime has them.
  - Power, Move and Edit resources only where the capability allows.
- **Seam:** workload.
- **Meerkat:** `workloads/<name>.toml` holds the `WorkloadSpec` (source, resources, mounts, networks, routes, env, secret refs, placement target).
- **Sensitive:** environment and cloud credentials never reach the view. Credentials are secret refs on the spec.

### Deploy (`/deploy`) · [orca#1618](https://gitea.scottkey.me/argyle-labs/orca/issues/1618)

- A `Draft` of kind `deploy`, in four steps:
  1. App: the artifacts with their kind.
  2. Target: systems, a cluster and cloud accounts. One that cannot take the artifact is unavailable, with the server's reason.
  3. Provider: only the providers matched for that artifact and target.
  4. Settings: fields that depend on the provider, such as memory only for an edge function.
- One `Plan`: artifact, placement, billing for a cloud target, a health wait, and the meerkat write. A billable plan needs `super-admin`.
- **Seam:** `DeployProvider` plus workload.
- **Meerkat:** `workloads/<name>.toml`.

### Services (`/services`, `/services/new`, `/services/[id]`) · [orca#1602](https://gitea.scottkey.me/argyle-labs/orca/issues/1602)

- `service.overview` → `ServiceList {health, headline, attention, services[{service, summary, health, headline}], actions}`. New service is a server action.
- `service.view {serviceId}` → `ServiceView {service, subtitle, source, health, headline, attention, sections, history, actions}`.
  - Each section has `seam`, `title`, `providers`, `health`, `facts`, `collections`, `remediation`, `actions`, and a link to its fleet view with the server's label.
  - The app section is split by seam into Users (account), Libraries (library) and Settings (settings).
- New service and Edit open the `service` draft. Edit opens at the step the action names.
- **Seam:** service composition, a cross-seam composite.
- **Meerkat:** `services/<name>.toml` holds the `ServiceSpec`:
  - placement;
  - network;
  - routes;
  - storage `[{share, path, readOnly}]`;
  - app users (secret refs only);
  - backup.
- **Sensitive:** the first admin password is a `secret` field. It is write-only, stored as a secret, and never sent back. Plans say "stored in the orca secret store".

### Backups (`/backups`) · [orca#1620](https://gitea.scottkey.me/argyle-labs/orca/issues/1620)

- `backup.overview`: a `SeamPage` with these blocks:
  - Coverage: how, where, when, and checksum `Status`.
  - Datastores: server `progress`.
  - Jobs: each with its meerkat source.
- A stale backup is a finding with prune and run-now plans.
- Restore is a form, then a plan with a safety snapshot and a typed confirmation.
- **Seam:** backup.
- **Meerkat:** `backups/jobs/<job>.toml` and `backups/<subject>.toml`.

### Users (`/users`) · [orca#1621](https://gitea.scottkey.me/argyle-labs/orca/issues/1621)

- `account.overview`: a `SeamPage` with these blocks:
  - People: per-app access badges, Edit access, and Send a sign-in link.
  - Apps: how each app signs in.
- `AccountDrift` (an app account with no person) offers link or remove.
- **Seam:** account and identity.
- **Meerkat:** `people/people.toml` and `people/accounts.toml`.
- **Sensitive:** email is a `masked` field. No password is ever shown. Sign-in is by a one-time link.

### Libraries (`/libraries`) · [orca#1622](https://gitea.scottkey.me/argyle-labs/orca/issues/1622)

- `library.overview`: a `SeamPage` with every library and its app, plus gap findings.
- Readable by every role. Members get the rows with no actions.
- **Seam:** library.
- **Meerkat:** `libraries/<library>.toml`.

### Downloads (`/downloads`) · [orca#1623](https://gitea.scottkey.me/argyle-labs/orca/issues/1623)

- `acquire.overview`: a `SeamPage` with queue progress, download clients with a VPN-port badge, and `StuckGrab` and `IncompleteOnNetwork` findings.
- Readable by every role.
- **Seam:** acquire and download.
- **Meerkat:** `downloads/<client>.toml`.

### Notifications (`/notifications`) · [orca#1624](https://gitea.scottkey.me/argyle-labs/orca/issues/1624)

- `notify.overview`: channels and rules.
- A failing channel offers a write-only `secret` replacement.
- **Seam:** notify.
- **Meerkat:** `notify/channels/<name>.toml` and `notify/rules.toml`. Secrets are refs only.

### Secrets (`/secrets`) · [orca#1625](https://gitea.scottkey.me/argyle-labs/orca/issues/1625)

- `secret.overview`: references with users and rotation `Status`. Rotate is a plan; Replace value is a write-only form.
- **Seam:** secrets and account rotation.
- **Meerkat:** `secrets/refs.toml` holds references and their policy, never values.
- **Sensitive:** no value is ever serialized. Names are aliased in privacy mode (`secret-N`).

### Plugins and plugin settings (`/plugins`, `/plugins/[id]`) · [orca#1626](https://gitea.scottkey.me/argyle-labs/orca/issues/1626)

- `plugin.overview`: plugins with the seams they implement. A plugin with non-seam tools is a finding.
- `plugin.view {pluginId}`: facts, and Protected settings as set or empty rows, with write-only Set and Replace forms and a Clear plan.
- **Seam:** the plugin-scoped protected store. Core enforces that only the plugin reads its values.
- **Meerkat:** `plugins/<plugin>.toml` holds the version and instance. Protected values never go to git.

### Rollouts (`/rollouts`) · [orca#1554](https://gitea.scottkey.me/argyle-labs/orca/issues/1554)

- `rollout.overview`: a `SeamPage` with these blocks:
  - Policy facts, with Edit policy.
  - The current rollout as `stages`.
  - History.
- A halted wave offers roll back or retry.
- **Meerkat:** `fleet/rollout.toml`.

### Config changes (`/changes`) · [orca#1628](https://gitea.scottkey.me/argyle-labs/orca/issues/1628)

- `change.overview`: meerkat facts, drift findings (apply git to live, or write live to git), and Changes from meerkat.
  - Each incoming commit shows its validation; an invalid commit lists every error at once.
  - Each shows its state: applied, scheduled, held for approval, or ready.
  - A held plan offers Approve for the elevated role.
- Today it shows the repo, head, applied commit and any held plan. The incoming-commit list, validation and drift arrive with #1628.
- **Gap:** today `config.source.apply`, `pull`, `push` and `sync` take `NotImplementedArgs`. #1628 makes them real.

### Storage · [orca#1585](https://gitea.scottkey.me/argyle-labs/orca/issues/1585)–[#1589](https://gitea.scottkey.me/argyle-labs/orca/issues/1589)

The disk, mount, rank and probe, and replication view models keep their purpose-built shapes, with these changes:

- **Framing:** `title: Text` and `scopes[{id, label, current}]` replace `Scope {system, systems}` and the client-built "Disks on …" titles.
- **Overview rows:** a system row has `usage: Progress` instead of `usedBytes` and `totalBytes`.
- **Disks:** `DiskList` has `groups[{system, disks}]` instead of a flat list the client grouped. A disk has `size`, `mediaLabel`, and serial and device path folded into `facts`.
- **Mounts:** these carry `Status`:
  - a mount (`status`);
  - a source (`status`);
  - a mount event (`status`);
  - a probe (`status`; `reachable`, `read` and `write` are gone).

  A context has `kindLabel`.
- **Replication:**
  - A pair has a server-composed `title` (`media: willow ↔ maple`), `kindLabel`, and `status`.
  - An endpoint has `roleLabel`.
  - A conflict version has `summary`.
  - An engine capability has `features: EngineFeature[]` instead of three bools.
- **Meerkat:** `storage/shares/<share>.toml` and `storage/replication/<pair>.toml`. Disks are observed, not declared.

### Network · routes [orca#1591](https://gitea.scottkey.me/argyle-labs/orca/issues/1591) · interfaces, router, DNS and migration [orca#1627](https://gitea.scottkey.me/argyle-labs/orca/issues/1627)

- **Status:** a realization, an interface, a resolution answer, a migration item and a migration stage each carry `status: Status`. A stage also has `current`.
- **Kinds:** `RouteRow.kindLabel` is required.
- **Removed:** `family`, `feature`, `expected` and the address `family`.
- **Meerkat:** `network/routes/<entity>.toml`, `network/router.toml` and `network/dns.toml`.

### Logs · [orca#1617](https://gitea.scottkey.me/argyle-labs/orca/issues/1617)

`log.view {subjectId}` → `LogView {subject, title, lines[{id, at, level, text}]}`.

## Native sufficiency

An iOS or Android client needs six things, with no knowledge of any plugin, provider or seam schema:

1. A renderer for the shared primitives.
2. One `SeamPage` renderer.
3. A tree for `TopologyView`.
4. A `Draft` form engine.
5. The plan sheet.
6. The purpose-built storage and network views.

Those six are the full contract: every screen above is a composition of them.

Navigation is `Target.kind` mapped to native routes. Roles are enforced by the server: a forbidden screen answers `403` with the message to show, and readable screens arrive with actions already removed.

## Sensitive data

- **Secret values:** never serialized.
  - `secret` fields are write-only input.
  - Plans say where a value is stored, never what it is.
  - The plugin store returns only set or empty.
- **Names and addresses:** every name is a `Ref` and every address an `addr` segment, so privacy mode aliases and masks them on every platform.
- **Raw provider data:** absent. View models carry wording and refs only.

## Meerkat: both directions

- **UI edit → meerkat:**
  - Every plan that changes declared state sets `config` ("Writes `workloads/jellyfin.toml` in meerkat as a commit").
  - `plan.apply` returns the commit.
  - Each declared object shows its `source` (path, commit and drift).
- **Merge → orca:** Config changes lists each incoming commit with its validation, its plan (whose `origin` names the merge) and its state. Elevated or billable plans from a merge authorized below their level are held for the elevated role.
- **Today:** `change.overview` reads `config.source.status`. Journeys exercise both directions with test fixtures only.

## What moved to the server

### Removed from the client

| What | Where it was |
| --- | --- |
| Label and tone tables | `storage/labels.ts`, `network/labels.ts`, plan risk and change kinds |
| Byte formatting | `fmtBytes` on four screens |
| Disk grouping | Disks screen |
| Replication endpoint ordering and title | Replication screen |
| Scope titles and chips | four storage screens |
| The disk facts list | Disks screen |
| Route kind lookup | route editor |
| The service editor | `ServiceEditor.svelte`, about 400 lines: step machine, field visibility, per-target runtimes, per-app versions, add-row defaults, field-to-step mapping |
| Nav and its role filter | `nav.ts`, `navFor`, `isAdmin` |
| The admin gate | `AdminArea`, `NeedsAdmin` |
| Command palette ranking | command palette |
| Plan change grouping | plan view |
| `ActionKind` | plan types |
| `ServiceSpec`, `ServiceDraft` and their sub-types | service types |
| Unused fields | `AppOption.plugin`, `PlanApplyOutput.appliedAt`, `InterfaceAddress.family`, `RouterCapability.feature`, `RouterSection.feature`, `ResolutionAnswer.expected`, `MigrationOption.family`, `MigrationView.family`, `SourceProbe.read`, `SourceProbe.write` |
| The client-side mock middleware | `PEACOCK_MOCK`, `dev:mock` |

### What unavoidably stays client-side, and why

| Logic | Why it stays |
| --- | --- |
| Privacy aliasing (`nameOf`, `plain`, `addrOf`) | It is a display transform the user toggles for screenshots, so the server never knows it is on. Aliases are stable per `Ref.id`, which is why the server sends refs and addresses as segments. |
| Relative time from epoch timestamps (`relTime`) and the plan expiry countdown | Plain locale rendering of `at` and `expiresAt`. Sending "3 hours ago" would go stale. |
| Typed input held between server round trips | Draft input before submit. |
| Highlighting the current nav item or tab from the URL | Local UI state. |
| Generic control words (Cancel, Next fallback, Remove, Add …, "Choose …" placeholder, Preview) | Platform chrome. Each platform localizes its own controls. Open question below. |
| The replication editor and the routes editor | They still hide controls from server capabilities, `features` and `routeKinds`. Moving them to drafts removes this. Tracked on [orca#1588](https://gitea.scottkey.me/argyle-labs/orca/issues/1588) and [orca#1591](https://gitea.scottkey.me/argyle-labs/orca/issues/1591). |
| Systems (`/systems`) and Releases | Still built on raw real verbs with client derivation: health, joins and filters. They need view models like the rest. Not migrated in this pass. |

## Architecture feedback

1. **View models are a client surface.** `projects/views` serves them, one module per seam, with that seam's fixtures beside it. Once a seam's real verbs land, its view module belongs in the seam's crate. The open question is whether views stay one crate.
2. **View and plan verbs are not reads under the verb-shape rule.** Verbs such as `overview`, `view`, `summary`, `index`, `options`, `editor`, `resolve`, `probe`, `search` and `open`, and `plan` itself, would be gated as mutations unless marked `execute_gated = false`. Computing a plan never mutates state; only `plan.apply` does. `verb_shape::is_read_shaped` could learn `view` and `plan`.
3. **OrcaError needed a `field`.** Validation must land on an input, so this branch adds an optional `field` to `OrcaError`. Drafts return all problems at once instead.
4. **Capabilities as enum lists apply to view models too.** `FormField.behaviors` and `EngineCapability.features` replace bools, as the seams doc requires for capabilities.
5. **One `OciImage` per app keeps the deploy draft small.** Target availability ("takes OCI image or VM image") and provider matching are the only per-target logic, and both live in core.
6. **`systemId` is taken.** orca reads a top-level `systemId` as "run this on that system" and forwards the call. View arguments that scope by system use `scopeId` instead.
7. **OpenAPI names are global.** `Capability`, `Health`, `LogLine` and `TargetKind` collided with existing orca schemas. They are now `CapabilityRow`, `HealthLevel`, `LogEntry` and `DestinationKind`.
8. **Copy belongs with the view models.** Every label is server wording. The seams doc should say the view layer owns copy, so CLI, MCP and every app read the same words.

## Running it

1. Build orca from `feat/view-apis`: `cargo build -p orca-server --bin orca`.
2. Run it on its own port with an isolated home, as shown below.
3. Run peacock against it, on 12014 and never 12001: `ORCA_URL=https://127.0.0.1:12020 npx vite --port 12014`, from `ui/packages/app`.

```sh
ORCA_HOME=<dir> ORCA_HTTP_PORT=12020 ORCA_HTTPS_PORT=12021 ORCA_MESH_PORT=12022 orca serve --port 12020
```

Journeys use their own Playwright fixtures (`ui/packages/app/e2e/journeys`). Those are test data only, and the site never serves them.

## Open questions

1. **One `views` crate or a view module beside each seam?** The branch uses one crate, `projects/views`, with a module per area, composing existing verbs through `dispatch`. As each seam lands, its view could move into the seam's crate.
2. **Should `view` and `plan` count as read-shaped verbs?** See [Architecture feedback](#architecture-feedback), item 2.
3. **Native coverage exceptions.** The new stories point their iOS and Android `exception` at [peacock#81](https://gitea.scottkey.me/argyle-labs/peacock/issues/81), as the storage and network stories do, because native issues were not to be filed. Is that the right URL?
4. **Generic control words on the client.** Should orca send the wording of Cancel, Remove, Add and the select placeholder too, or are those platform chrome?
